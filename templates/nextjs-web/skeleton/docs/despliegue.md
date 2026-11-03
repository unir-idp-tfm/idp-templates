# Despliegue

El despliegue sigue el modelo GitOps: este repositorio contiene el código y
[`${{ values.gitopsRepo }}`](https://github.com/${{ values.org }}/${{ values.gitopsRepo }})
el estado deseado. Argo CD reconcilia el clúster con este último.

```text
push a main ──► CI: lint, tipos, build
                └─► imagen ${{ values.image }}:sha-<commit>
                    └─► commit en ${{ values.gitopsRepo }}: apps/${{ values.name }}/kustomization.yaml
                        └─► Argo CD sincroniza el namespace ${{ values.namespace }}
```

## Dónde está cada cosa

| Recurso | Ubicación |
|---|---|
| Manifiestos | `apps/${{ values.name }}/` en `${{ values.gitopsRepo }}` |
| Application de Argo CD | `argocd/applications/${{ values.name }}.yaml` en `${{ values.gitopsRepo }}` |
| Namespace | `${{ values.namespace }}` |
| Réplicas iniciales | ${{ values.replicas }} |

## Volver a una versión anterior

Revierte el commit de despliegue en `${{ values.gitopsRepo }}` (`git revert`).
Argo CD aplicará la etiqueta de imagen anterior en la siguiente sincronización.

## Secretos necesarios

El trabajo `deploy` del flujo de CI necesita el secreto `GITOPS_TOKEN`
(definido a nivel de organización) con permiso de escritura sobre
`${{ values.gitopsRepo }}`.
