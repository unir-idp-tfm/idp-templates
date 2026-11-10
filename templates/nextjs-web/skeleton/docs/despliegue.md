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

El trabajo `deploy` del flujo de CI se autentica con la GitHub App de la plataforma
(`unir-idp-tfm-gitops`), que solo puede escribir en `${{ values.gitopsRepo }}`. Usa la
variable `GITOPS_APP_ID` y el secreto `GITOPS_APP_PRIVATE_KEY` de este repositorio, que el
portal escribió al crearlo. Si faltan, la imagen se publica igualmente y la CI avisa de que
no ha actualizado `${{ values.gitopsRepo }}`.

## Documentación

Esta documentación se genera en el trabajo `docs` del flujo de CI con `techdocs-cli` y se
publica en el *bucket* de TechDocs, desde donde la muestra el portal. Necesita la variable de
organización `TECHDOCS_S3_BUCKET` y credenciales de AWS (variable `TECHDOCS_AWS_ROLE_ARN` o
secretos `AWS_*`). Si falla, el despliegue no se ve afectado: es un trabajo independiente.
