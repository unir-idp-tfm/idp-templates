# ADR-19: Una plantilla por lenguaje frente a una plantilla parametrizada

**Estado:** Aceptado  
**Fecha:** 2026-11-01  
**Actualizado:** 2026-12-03 (redactado a partir de la plantilla `nextjs-web`, tarjeta INF-09)  
**Responsable:** Héctor López  
**Proyecto:** Internal Developer Platform (IDP)  
**Fase:** Implementación

## 1. Contexto

El _golden path_ del OE4 es una plantilla del _scaffolder_ de Backstage que da de alta un
servicio completo: repositorio con código, `Dockerfile`, workflow de CI, `catalog-info.yaml` y
documentación, más la PR de alta en `idp-gitops` con sus manifiestos. El criterio que decide si
la plantilla sirve es que el servicio llegue al clúster **sin retoques manuales** (métricas M3 y
M6), y cada campo del formulario es un paso manual más.

El lenguaje del servicio no es un detalle aislado: decide el esqueleto del código, el
`Dockerfile`, los pasos de la CI (instalar, comprobar tipos, compilar), el puerto y la ruta de
salud que usan las sondas de Kubernetes. Hay que decidir si cada lenguaje tiene su propia
plantilla o si una sola plantilla lo recibe como parámetro.

## 2. Alternativas consideradas

### Alternativa A. Una plantilla parametrizada

**Descripción:** un único `template.yaml` con un campo `lenguaje` (y `puerto`) y pasos
condicionados que eligen el esqueleto según el valor.

**Ventajas:**

- Un único formulario en el portal.
- Las partes comunes (manifiestos de `gitops/`, `catalog-info.yaml`, documentación) se
  mantienen en un solo sitio.

**Desventajas:**

- El formulario gana dos campos visibles, y con ellos dos pasos manuales y dos fuentes de error:
  un puerto que no coincide con el del código deja el servicio sin responder.
- La plantilla se llena de condiciones, porque el `Dockerfile`, la CI, el puerto y la ruta de
  salud cambian con el lenguaje.
- Cada cambio obliga a probar todas las combinaciones, y un error en un lenguaje rompe la
  plantilla de todos.

### Alternativa B. Una plantilla por lenguaje

**Descripción:** cada lenguaje o _stack_ tiene su plantilla, con su esqueleto, su `Dockerfile`,
su CI y su puerto. Elegir la plantilla en el portal es elegir el lenguaje.

**Ventajas:**

- El formulario no pregunta ni el lenguaje ni el puerto: los fija la plantilla y no pueden
  quedar incoherentes con el código.
- Cada plantilla es autocontenida y se prueba de principio a fin por separado.
- Añadir un lenguaje no toca las plantillas que ya funcionan.

**Desventajas:**

- Las partes comunes se repiten en cada plantilla, y un cambio en el contrato con `idp-gitops`
  hay que aplicarlo en todas.

## 3. Decisión

Se adopta la **alternativa B**: una plantilla por lenguaje.

- La primera es `nextjs-web`: aplicación web en Next.js con TypeScript, con el puerto 3000 y la
  ruta de salud `/api/health` fijados en el `Dockerfile` y en los manifiestos.
- Los campos visibles son los que no se pueden deducir: nombre, descripción, propietario, ciclo
  de vida, réplicas y tarjeta de Trello. Los valores de plataforma van ocultos y con valor por
  defecto.
- Lo que deben tener en común todas las plantillas (anotaciones de `catalog-info.yaml`,
  documentación, CI que publica en GHCR y actualiza `idp-gitops`, estructura de `gitops/`) se
  fija en el apartado "Cómo añadir una plantilla nueva" del `README`. La estructura de `gitops/`
  es contrato con la capa C y no se cambia sin acordarlo.

## 4. Consecuencias

### Consecuencias positivas

- El formulario de `nextjs-web` no pide ni lenguaje ni puerto: menos pasos manuales y ningún
  puerto incoherente.
- Una plantilla nueva no puede romper las existentes.

### Consecuencias negativas y compromisos

- Las partes comunes se duplican. Un cambio de contrato, como retirar el secreto `ghcr-pull`
  tras el ADR-13, hay que repetirlo en cada plantilla.
- Por ahora solo hay una plantilla: el _golden path_ cubre aplicaciones Next.js. Otro lenguaje
  exige una plantilla nueva.

## 5. Validación prevista

Un servicio creado desde la plantilla debe llegar al clúster y responder sin tocar ningún
fichero generado (paso 8 del `README` y métricas M3 y M6).

Estado a 3 de diciembre de 2026: desde `nextjs-web` se crearon los servicios
`svc-nextjs-app-test-*`, con sus manifiestos en `idp-gitops/apps/` y su Application de Argo CD.
La medición formal de M3 y M6 se hace en la evaluación (I6).

## 6. Relación con el TFM

- **OE4:** plantillas que materializan al menos un _golden path_.
- **Tareas 14 a 21** de la capa B y tarjeta **B5** del tablero.
- Métricas M3 y M6; apartado **3.3.3** de la memoria y **Anexo B**.
- ADR-01 (Backstage), ADR-10 (estructura de `idp-gitops`) y ADR-13 (imágenes en GHCR).
