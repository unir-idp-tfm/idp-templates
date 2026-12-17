# Desarrollo

Requisitos: Node.js 22 (ver `.nvmrc`) y npm.

```bash
npm ci
npm run dev        # http://localhost:3000
```

| Script | Qué hace |
|---|---|
| `npm run dev` | Servidor de desarrollo con recarga en caliente |
| `npm run lint` | ESLint con la configuración de Next.js |
| `npm run typecheck` | Comprobación de tipos con TypeScript |
| `npm run build` | Build de producción (salida *standalone*) |

## Probar la imagen en local

```bash
docker build -t ${{ values.name }}:local .
docker run --rm -p 3000:3000 ${{ values.name }}:local
curl http://localhost:3000/api/health
curl http://localhost:3000/metrics
```

## Documentación

Esta documentación vive en `docs/` y se publica en TechDocs. Para previsualizarla:

```bash
npx @techdocs/cli serve
```
