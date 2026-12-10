# idp-templates

Plantillas del *scaffolder* de Backstage para el portal interno (`idp-portal`).
Cada plantilla es un *golden path*: un formulario en el portal que da de alta un
servicio completo sin pasar por el equipo de plataforma.

Probadas con la versión de Backstage indicada en [`backstage.json`](backstage.json)
(ADR-04: las plantillas y el portal pueden desincronizarse).

## Plantillas

| Plantilla | Tipo | Qué genera |
|---|---|---|
| [`nextjs-web`](templates/nextjs-web) | `website` | Aplicación web en Next.js con TypeScript |

Hay una plantilla por lenguaje, en lugar de una sola con el lenguaje como parámetro: así el
formulario no pide ni lenguaje ni puerto. La decisión está en el
[ADR-19](docs/adr/ADR-19-una-plantilla-por-lenguaje.md).

## Qué hace `nextjs-web`

```text
Formulario del portal
  │
  ├─ 1. fetch:template            skeleton/ → código (con /metrics), Dockerfile, CI, catalog-info, docs
  ├─ 2. publish:github            crea unir-idp-tfm/svc-<nombre> (su CI construye sha-<commit inicial>)
  ├─ 3. fetch:template            gitops/   → manifiestos, ServiceMonitor, panel de Grafana y Application
  │                                           de Argo CD, con newTag: sha-<commit inicial>
  ├─ 4. publish:github:pull-request  PR a idp-gitops con apps/<nombre>/ y argocd/applications/<nombre>.yaml
  └─ 5. catalog:register          registra el componente (TechDocs incluida)

Después, en cada push a main de svc-<nombre>:
  CI: lint → tipos → build → imagen ghcr.io/unir-idp-tfm/svc-<nombre>:sha-<commit>
      → commit en idp-gitops (newTag) → Argo CD sincroniza
```

Las imágenes solo llevan la etiqueta inmutable `sha-<commit>`, nunca `latest`: cada pod
se puede rastrear hasta el *commit* que lo construyó. Por eso los manifiestos se generan
después de crear el repositorio: la PR de alta ya fija la imagen del *commit* inicial, que
la CI publica en ese primer *push*. Si la PR se fusiona antes de que termine la CI, el pod
espera en `ImagePullBackOff` y arranca solo en cuanto la imagen existe y es pública.

**Paso manual tras la primera CI:** hacer pública la imagen `svc-<nombre>` en GHCR
(*Package settings → Change visibility → Public*). El clúster descarga las imágenes sin
secreto (ADR-13), pero GHCR crea privado el paquete de un repositorio privado y GitHub no
permite cambiar su visibilidad por API. El portal lo recuerda en los siguientes pasos del
alta y en la PR de `idp-gitops`. Además, el trabajo `image` de la CI intenta descargar la
imagen sin credenciales justo después de publicarla y, si es privada, deja un aviso con el
enlace a sus ajustes (sin hacer fallar la CI).

### Estructura

```text
templates/nextjs-web/
├── template.yaml        # parámetros y pasos
├── skeleton/            # contenido del repositorio svc-<nombre>
└── gitops/              # contenido de la PR a idp-gitops
    ├── apps/${{ values.name }}/              # Kustomize: Deployment, Service, Ingress,
    │                                         # ServiceMonitor y panel de Grafana (dashboard.json)
    └── argocd/applications/${{ values.name }}.yaml
```

### Parámetros

| Parámetro | Visible | Por defecto | Uso |
|---|---|---|---|
| `name` | sí | — | Nombre del componente, del Deployment y del repositorio `svc-<name>` |
| `description` | sí | — | Catálogo, `package.json`, página inicial |
| `owner` | sí | — | Propietario en el catálogo; su nombre (`group:default/guests` → `guests`) es la etiqueta `team` del pod |
| `lifecycle` | sí | `experimental` | Ciclo de vida en el catálogo |
| `replicas` | sí | `1` | Réplicas iniciales |
| `taskCode` | sí | `B5` | Tarjeta de Trello en la rama y el commit de la PR a `idp-gitops` |
| `org`, `gitopsRepo` | no | `unir-idp-tfm`, `idp-gitops` | Valores de plataforma |
| `baseDomain`, `ingressClass` | no | `idp-tfm.duckdns.org`, `traefik` | Host `<name>.<baseDomain>` del Ingress |
| `tlsIssuer` | no | `letsencrypt-staging` | ClusterIssuer de cert-manager; `letsencrypt` para certificados de confianza |

El namespace no es un parámetro: se calcula como `svc-<name>`, uno por servicio,
siguiendo la convención de `idp-infra`.

## Requisitos de plataforma

Para que el alta funcione de principio a fin:

1. **Portal:** `idp-portal` descubre el `catalog-info.yaml` de este repositorio (proveedor
   `catalog.providers.github`, cada 30 minutos) y se autentica como la GitHub App
   `unir-idp-tfm-portal`, instalada en todos los repositorios, que puede crear repositorios,
   abrir PR en `idp-gitops` y escribir variables y secretos de Actions.
2. **Credenciales de la CI hacia `idp-gitops`:** la GitHub App `unir-idp-tfm-gitops`, con
   permiso de escritura solo sobre `idp-gitops`. La organización está en el plan Free, donde
   los secretos de organización no llegan a los repositorios privados, así que
   `publish:github` escribe en cada repositorio nuevo la variable `GITOPS_APP_ID` y el
   secreto `GITOPS_APP_PRIVATE_KEY`. Sus valores salen de `scaffolder.defaultEnvironment` en
   `idp-portal` (variables de entorno `GITOPS_APP_ID` y `GITOPS_APP_PRIVATE_KEY`). Sin ellos,
   la CI publica la imagen y avisa de que no ha actualizado `idp-gitops`.
3. **Argo CD** aplica todo lo que haya en `idp-gitops/argocd/applications/`
   (patrón *app of apps*). La *Application* va en el proyecto `services` (ADR-14), que
   solo permite desplegar en `svc-*` los tipos de recurso del contrato, y crea el namespace
   `svc-<name>` (`CreateNamespace=true`).
4. **Imagen pública en GHCR** (ADR-13): los manifiestos no llevan `imagePullSecrets`. Ver
   el paso manual tras la primera CI, más arriba.
5. **Ingress** de Traefik en `https://<name>.idp-tfm.duckdns.org`, como fija `idp-infra`
   (ADR-09): DuckDNS resuelve cualquier subnombre hacia el balanceador de Traefik y
   cert-manager emite el certificado por HTTP-01 con el emisor `tlsIssuer`.
6. **TechDocs:** el trabajo `docs` de la CI genera la documentación con `techdocs-cli` y la
   publica en S3. Usa valores **de organización**, que en el plan Free solo llegan a los
   repositorios públicos; por eso `publish:github` crea el repositorio con
   `repoVisibility: public`:
   - la variable `TECHDOCS_S3_BUCKET`, con el *bucket* que lee el portal;
   - los secretos `AWS_ACCESS_KEY_ID`, `AWS_SECRET_ACCESS_KEY` y `AWS_SESSION_TOKEN` de la
     sesión del laboratorio, que caducan con ella. Los actualiza
     `idp-portal/scripts/techdocs-credentials.sh` al empezar cada sesión.

   Un servicio creado durante la sesión los recibe sin ningún paso. Si faltan, la
   documentación se genera pero no se publica: la CI deja un aviso y no bloquea el
   despliegue.
7. **Observabilidad** (contrato de plataforma de `idp-gitops`, apartado 4): el servicio
   expone en `/metrics` las cuatro señales doradas con `prom-client`, con las etiquetas
   `service` y `version` en cada serie. La PR de alta añade a `apps/<name>/`:
   - un `ServiceMonitor` (puerto `http`, cada 30 s, `podTargetLabels: [app, team]`), que
     Prometheus recoge de cualquier namespace;
   - las etiquetas `app: <name>` y `team: <nombre del owner>` en todos los recursos y en el pod;
   - el panel `<name> · señales doradas` (copia del de `tasks-api`) como ConfigMap
     `dashboard-golden-signals-<name>` con la etiqueta `grafana_dashboard: "1"`, que el
     *sidecar* de Grafana carga de cualquier namespace. Su `uid` es
     `golden-signals-<name>`, recortado a 40 caracteres, el máximo de Grafana.

   El `catalog-info.yaml` lleva `grafana/dashboard-selector: "tags @> 'service:<name>'"`,
   así que la ficha del componente muestra la tarjeta del panel. El proyecto `services` de
   Argo CD ya admite `ServiceMonitor` y `ConfigMap`. El detalle para quien desarrolla el
   servicio está en el `docs/observabilidad.md` que se genera con él.

## Cómo añadir una plantilla nueva

1. **Crea una rama** siguiendo las convenciones, por ejemplo
   `feat/<tarjeta>/<nombre-plantilla>`.
2. **Crea el directorio** `templates/<nombre-plantilla>/` con la misma estructura que
   `nextjs-web`:
   - `template.yaml`: con `metadata.name` único, `spec.owner`, `spec.type` y la etiqueta
     `golden-path` en `metadata.tags`.
   - `skeleton/`: contenido del repositorio `svc-<nombre>`.
   - `gitops/`: si el servicio se despliega en el clúster.
3. **Pide pocos parámetros y con valores por defecto.** Cada campo visible es un paso
   manual más para quien da de alta el servicio. Los valores de plataforma (`org`,
   `gitopsRepo`, `baseDomain`, etc.) van ocultos con `ui:widget: hidden`.
4. **El esqueleto debe incluir siempre:**
   - `catalog-info.yaml` con las anotaciones acordadas: `backstage.io/kubernetes-id`,
     `backstage.io/kubernetes-namespace`, `argocd/app-name`, `backstage.io/techdocs-ref` y
     `grafana/dashboard-selector`;
   - `GET /metrics` con las métricas del contrato de observabilidad, y en `gitops/` su
     `ServiceMonitor` y su panel (ver `nextjs-web`);
   - `mkdocs.yml` y `docs/index.md`, para que la documentación aparezca en TechDocs;
   - `Dockerfile` y el workflow de CI que publica la imagen en GHCR y actualiza `idp-gitops`,
     con el trabajo `docs` que publica la documentación (entidad `default/Component/<nombre>`);
   - un endpoint de salud para las sondas de Kubernetes.
5. **No cambies la estructura de `gitops/` por tu cuenta.** Los manifiestos van en
   `apps/<nombre>/` y la *Application* en `argocd/applications/<nombre>.yaml`, en el
   proyecto `services` y sin `imagePullSecrets`. Esa estructura es un contrato con
   `idp-gitops` (Moisés): cualquier cambio se acuerda antes.
6. **Registra la plantilla** añadiendo su ruta a `spec.targets` en
   [`catalog-info.yaml`](catalog-info.yaml). Las ubicaciones de tipo `url` no admiten
   comodines, así que si no la añades, el portal no la ve.
7. **Añádela a la tabla** de la sección [Plantillas](#plantillas).
8. **Pruébala** como se explica en el apartado siguiente. Después da de alta un servicio
   real y comprueba que responde en el clúster sin tocar ningún fichero generado. Si hay
   que retocar algo, la plantilla no está terminada.
9. Si la has probado con otra versión de Backstage, actualiza
   [`backstage.json`](backstage.json).

## Probar la plantilla en local

El portal carga las plantillas desde `main` en GitHub. Para probar una rama sin
fusionarla, registra temporalmente la URL de la rama en *Register existing component*:

```text
https://github.com/unir-idp-tfm/idp-templates/blob/<rama>/catalog-info.yaml
```

Para comprobar el código generado sin crear repositorios, usa el **Template Editor**
del portal (`/create/edit`) con la opción de *dry run*.

Todos los ficheros de `skeleton/` y `gitops/` pasan por el motor de plantillas de
`fetch:template`, que solo interpreta `${{ ... }}`, `{% ... %}` y `{# ... #}`, y falla si
encuentra un `#}` suelto. Por eso `${datasource}` o `{{route}}` del panel de Grafana se copian
tal cual, y el workflow de GitHub Actions, que usa `${{ ... }}`, va dentro de
`{% raw %}`/`{% endraw %}`.

## Convenciones

Ramas `tipo/codigo-de-tarea/descripcion` y commits Conventional Commits; ver
`scripts/git/` y ejecutar `scripts/setup-git.sh` una vez tras clonar.
