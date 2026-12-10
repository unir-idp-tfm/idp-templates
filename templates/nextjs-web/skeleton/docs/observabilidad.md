# Observabilidad

El servicio cumple desde su primer despliegue el contrato de observabilidad de la plataforma
(`${{ values.gitopsRepo }}/docs/contrato-plataforma.md`, apartado 4): expone las cuatro señales
doradas en `/metrics`, Prometheus las recoge y Grafana las muestra en un panel propio, que
también aparece en la ficha del componente en el portal.

```text
${{ values.name }} ── GET /metrics ──► Prometheus (ServiceMonitor, cada 30 s)
                                       └─► Grafana: «${{ values.name }} · señales doradas»
                                           └─► tarjeta de Grafana en la ficha del portal
```

## Métricas que expone

| Señal | Métrica | Tipo |
|---|---|---|
| Tráfico | `http_requests_total{method,route,status_code}` | Contador |
| Errores | `http_requests_total{status_code=~"5.."}` | La misma serie |
| Latencia | `http_request_duration_seconds{method,route,status_code}` | Histograma |
| Saturación | `http_requests_in_flight` y las métricas por defecto de Node.js (`nodejs_eventloop_lag_seconds`, CPU, memoria) | Gauge |
| Versión | `app_info` (siempre 1) | Gauge |

Todas las series llevan las etiquetas `service="${{ values.name }}"` y `version` (`sha-<commit>`
de la imagen, o `dev` en local), que pone la propia aplicación. Prometheus añade `app` y `team`
desde las etiquetas del pod.

Para que el número de series no crezca sin control:

- no cuentan como tráfico las sondas (`/api/health`), el propio `/metrics` ni los recursos
  internos de Next.js (`/_next/*`);
- `route` es la ruta sin *query string*, con los segmentos numéricos y los UUID sustituidos por
  `:id` (`/pedidos/42` → `/pedidos/:id`);
- todas las respuestas 404 van a `route="unmatched"`, sea cual sea la URL pedida.

Si añades una ruta dinámica cuyo segmento no sea un número ni un UUID (por ejemplo un *slug*),
cada valor será una serie distinta: añade su patrón a `routeLabel` en `src/lib/http-route.ts`.

## Dónde está el código

| Fichero | Qué hace |
|---|---|
| `src/lib/metrics.ts` | Registro de `prom-client`, uno por proceso, y definición de las métricas |
| `src/instrumentation.ts` | Arranca la medición HTTP al iniciar el servidor (solo en el *runtime* de Node.js) |
| `src/lib/http-metrics.ts` | Mide cada petición con los canales `http.server.*` de `node:diagnostics_channel` |
| `src/lib/http-route.ts` | Calcula la etiqueta `route` y decide qué rutas no se cuentan |
| `src/app/metrics/route.ts` | Sirve `GET /metrics` en el formato de texto de Prometheus |

Para añadir una métrica propia, regístrala en el registro de `getMetrics()` (opción
`registers: [registry]`): así lleva también `service` y `version`.

## Dónde se ven

- **Portal:** tarjeta de Grafana en la ficha del componente. La encuentra por la anotación
  `grafana/dashboard-selector` del `catalog-info.yaml`, que busca la etiqueta
  `service:${{ values.name }}`.
- **Grafana:** panel «${{ values.name }} · señales doradas» (búscalo por la etiqueta
  `service:${{ values.name }}`). Muestra versión desplegada, réplicas, peticiones por segundo,
  tasa de errores 5xx, latencia p50/p95/p99, peticiones en curso, *event loop*, CPU y memoria.
- **Prometheus:** el objetivo del servicio aparece con `up{service="${{ values.name }}"}`.

El panel y el ServiceMonitor están en `apps/${{ values.name }}/` de `${{ values.gitopsRepo }}`
(`dashboard.json` y `servicemonitor.yaml`). El panel no se puede editar desde Grafana: se cambia
en Git, como el resto de manifiestos.

## Probarlo en local

Con `npm run dev` en marcha, en otro terminal:

```bash
curl -s http://localhost:3000/ > /dev/null
curl -s http://localhost:3000/metrics | grep -E '^(app_info|http_requests_total)'
```
