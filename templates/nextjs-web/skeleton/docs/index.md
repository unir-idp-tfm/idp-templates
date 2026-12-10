# ${{ values.name }}

${{ values.description }}

| | |
|---|---|
| **Propietario** | `${{ values.owner }}` |
| **Ciclo de vida** | `${{ values.lifecycle }}` |
| **Repositorio** | [${{ values.org }}/${{ values.repoName }}](https://github.com/${{ values.org }}/${{ values.repoName }}) |
| **Imagen** | `${{ values.image }}` |
| **URL** | <https://${{ values.host }}> |

Aplicación web en **Next.js** (App Router y TypeScript) generada desde el
*golden path* del portal. Incluye desde el primer commit:

- Código de partida con un endpoint de salud en `/api/health`.
- Métricas de Prometheus en `/metrics` con las cuatro señales doradas, un panel en Grafana
  y su tarjeta en la ficha del portal (ver [Observabilidad](observabilidad.md)).
- `Dockerfile` multietapa con salida *standalone* y usuario sin privilegios.
- Integración continua en GitHub Actions: lint, tipos, build, imagen en GHCR
  y actualización del repositorio GitOps.
- Manifiestos de Kubernetes y *Application* de Argo CD en
  [`${{ values.gitopsRepo }}`](https://github.com/${{ values.org }}/${{ values.gitopsRepo }}/tree/main/apps/${{ values.name }}).
- Registro en el catálogo y esta documentación en TechDocs.
