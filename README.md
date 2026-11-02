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

## Qué hace `nextjs-web`

```text
Formulario del portal
  │
  ├─ 1. fetch:template            skeleton/ → código, Dockerfile, CI, catalog-info, docs
  ├─ 2. fetch:template            gitops/   → manifiestos y Application de Argo CD
  ├─ 3. publish:github            crea unir-idp-tfm/svc-<nombre>
  ├─ 4. publish:github:pull-request  PR a idp-gitops con apps/<nombre>/ y argocd/applications/<nombre>.yaml
  └─ 5. catalog:register          registra el componente (TechDocs incluida)

Después, en cada push a main de svc-<nombre>:
  CI: lint → tipos → build → imagen ghcr.io/unir-idp-tfm/svc-<nombre>:sha-<commit>
      → commit en idp-gitops (newTag) → Argo CD sincroniza
```

### Estructura

```text
templates/nextjs-web/
├── template.yaml        # parámetros y pasos
├── skeleton/            # contenido del repositorio svc-<nombre>
└── gitops/              # contenido de la PR a idp-gitops
    ├── apps/${{ values.name }}/              # Kustomize: Deployment, Service, Ingress
    └── argocd/applications/${{ values.name }}.yaml
```

### Parámetros

| Parámetro | Visible | Por defecto | Uso |
|---|---|---|---|
| `name` | sí | — | Nombre del componente, del Deployment y del repositorio `svc-<name>` |
| `description` | sí | — | Catálogo, `package.json`, página inicial |
| `owner` | sí | — | Propietario en el catálogo |
| `lifecycle` | sí | `experimental` | Ciclo de vida en el catálogo |
| `replicas` | sí | `1` | Réplicas iniciales |
| `taskCode` | sí | `B5` | Tarjeta de Trello en la rama y el commit de la PR a `idp-gitops` |
| `org`, `gitopsRepo` | no | `unir-idp-tfm`, `idp-gitops` | Valores de plataforma |
| `namespace` | no | `apps` | Namespace compartido de los servicios |
| `baseDomain`, `ingressClass` | no | `apps.idp.local`, `nginx` | Host `<name>.<baseDomain>` del Ingress |
| `imagePullSecret` | no | `ghcr-pull` | Secreto para descargar imágenes privadas de GHCR |

## Requisitos de plataforma

Para que el alta funcione de principio a fin:

1. **Portal:** `idp-portal` registra `catalog-info.yaml` de este repositorio y su
   `GITHUB_TOKEN` puede crear repositorios en la organización y abrir PR en `idp-gitops`.
2. **Secreto `GITOPS_TOKEN`** a nivel de organización, con escritura en `idp-gitops`,
   disponible para los repositorios `svc-*`. Lo usa el trabajo `deploy` de la CI.
3. **Argo CD** aplica todo lo que haya en `idp-gitops/argocd/applications/`
   (patrón *app of apps*).
4. **Namespace `apps`** con el secreto `ghcr-pull` (tipo `kubernetes.io/dockerconfigjson`)
   para descargar las imágenes privadas de GHCR.
5. **Ingress** con la clase `nginx` y un DNS que resuelva `*.apps.idp.local`
   (ajustar `baseDomain` cuando se conozca el dominio real).

## Probar la plantilla en local

El portal carga las plantillas desde `main` en GitHub. Para probar una rama sin
fusionarla, registra temporalmente la URL de la rama en *Register existing component*:

```text
https://github.com/unir-idp-tfm/idp-templates/blob/<rama>/catalog-info.yaml
```

Para comprobar el código generado sin crear repositorios, usa el **Template Editor**
del portal (`/create/edit`) con la opción de *dry run*.

## Convenciones

Ramas `tipo/codigo-de-tarea/descripcion` y commits Conventional Commits; ver
`scripts/git/` y ejecutar `scripts/setup-git.sh` una vez tras clonar.
