# CatalogFix

**Catálogos limpios, importaciones sin sustos.**

CatalogFix es una plataforma SaaS (freemium) para propietarios de tiendas online, vendedores digitales y pequeños negocios que necesitan preparar sus catálogos de productos en CSV o Excel antes de importarlos en **Shopify**, **WooCommerce** u otras plataformas.

Sube un archivo → CatalogFix analiza su estructura, detecta errores en SKUs, precios, inventario, estados, códigos de barras, pesos, URLs y nombres de columna → aplica correcciones automáticas o edita a mano → descarga una versión optimizada y lista para importar.

> **Privacidad por diseño:** todo el análisis, las correcciones y la exportación ocurren en el navegador del usuario. El archivo nunca se sube a un servidor.

La interfaz está disponible en **español** e **inglés** (selector en la barra superior, preferencia guardada en cookie).

---

## Funcionalidades

- **Carga de archivos** `.csv`, `.tsv` y `.xlsx` (hasta 10 MB) arrastrando y soltando o desde el selector de archivos.
- **Detección automática de columnas** con un diccionario de sinónimos ES/EN y coincidencia parcial (por ejemplo `Precio`, `Precio de venta`, `Price`, `Variant Price`).
- **Análisis de más de 20 tipos de problemas** con severidad (error / advertencia) y filtros (todos, errores, advertencias, corregibles).
- **Correcciones automáticas** en un clic, individuales o masivas, con historial para **deshacer**.
- **Edición en línea** de cualquier celda en la vista de productos, con resaltado de celdas problemáticas.
- **Exportación optimizada** a CSV o Excel con la estructura de:
  - **Shopify** (product CSV: `Handle`, `Title`, `Body (HTML)`, `Published`, `Variant SKU`, `Variant Price`, `Variant Compare At Price`, `Variant Inventory Qty`, `Variant Grams: Weight`, `Variant Barcode`, `Image Src`…).
  - **WooCommerce** (`Type`, `SKU`, `Name`, `Published`, `In stock?`, `Stock`, `Regular price`, `Sale price`, `Categories`, `Images`, `Weight (kg)`…).
  - **Formato genérico** normalizado.
- **Modelo freemium** con límites por plan (Gratis, Pro y Business), funciones Pro (correcciones avanzadas y exportación `.xlsx`) y **pago real con QvaPay** (factura en QvaPay + verificación en servidor + activación automática).
- **Datos de ejemplo** para probar la aplicación sin preparar un archivo (también se puede descargar el CSV de ejemplo).
- **Landing page** completa (hero, funciones, cómo funciona, precios con facturación mensual/anual, FAQ, CTA).
- **Bilingüe ES / EN** con estructura i18n tipada.
- **Marca propia**: icono de CatalogFix como favicon (`icon.png`, `apple-icon.png`) y en el logotipo de la interfaz.

---

## Stack

| Capa | Tecnología |
| --- | --- |
| Framework | Next.js 13.5 (App Router) + React 18 + TypeScript |
| Estilos | Tailwind CSS 3.4 |
| Iconos | lucide-react |
| CSV | Papa Parse |
| Excel | `read-excel-file` (lectura) y `write-excel-file` (exportación `.xlsx`, carga diferida) |
| Pagos | QvaPay API v2 (`create_invoice` + consulta de transacción) desde route handlers de Next.js |
| Pruebas | `tsc` + `node:assert` (motor) y script de integración HTTP con QvaPay simulado (pagos) |
| Despliegue | GitHub + Cloudflare Pages (`@cloudflare/next-on-pages`, runtime Edge) |
| Fuentes | Inter + Plus Jakarta Sans variables autoalojadas (`next/font/local`, sin descargas de Google en build) |

> La versión de Next.js está fijada en 13.5 para funcionar también con Node 18.16+.

---

## Inicio rápido

```bash
npm install
npm run dev
```

Abre <http://localhost:3000>.

- `/` — landing page.
- `/app` — analizador de catálogos.
- `/app?demo=1` — analizador con el catálogo de ejemplo cargado.

Para **cobrar de verdad** con QvaPay necesitas credenciales de una app propia; consulta [Pagos con QvaPay](#pagos-con-qvapay). Sin credenciales, la app funciona en modo demo.

### Scripts

| Comando | Descripción |
| --- | --- |
| `npm run dev` | Servidor de desarrollo |
| `npm run build` | Build de producción |
| `npm start` | Sirve el build de producción |
| `npm run typecheck` | Comprobación de tipos (`tsc --noEmit`) |
| `npm run test:engine` | Pruebas del motor de análisis, corrección y exportación |
| `npm run test:billing` | Prueba de integración del pago con un QvaPay simulado (requiere `npm run build` previo) |
| `npm run test:security` | Pruebas de seguridad: cabeceras, límites de peticiones, manipulación de precios y tokens (requiere `npm run build` previo) |
| `npm run pages:build` | Build para Cloudflare Pages con `@cloudflare/next-on-pages` (vía `npx`) |
| `npm run pages:deploy` | Publica `.vercel/output/static` en Cloudflare Pages (vía `npx wrangler`) |

---

## Estructura del proyecto

```
CatalogFix/
├── scripts/
│   ├── test-engine.ts          # Pruebas del motor sin navegador
│   ├── test-billing.mjs        # Integración del pago (QvaPay simulado + build)
│   └── test-security.mjs       # Seguridad: cabeceras, rate limit, precios y tokens
├── .github/workflows/
│   └── deploy-cloudflare.yml   # CI: build con next-on-pages y deploy a Cloudflare Pages
├── public/
│   ├── catalogfix-icon.png     # Icono de la marca (256×256, PNG con transparencia)
│   └── _headers                # Cabeceras de seguridad para archivos estáticos (Cloudflare Pages)
├── src/
│   ├── app/
│   │   ├── layout.tsx          # Fuentes, providers de i18n y plan
│   │   ├── page.tsx            # Landing
│   │   ├── globals.css         # Tailwind + utilidades (rejilla, degradados…)
│   │   ├── icon.png            # Favicon (icono de CatalogFix)
│   │   ├── apple-icon.png      # Icono para iOS / marcadores
│   │   ├── not-found.tsx       # Página 404 (Edge Runtime)
│   │   ├── fonts/              # Inter y Plus Jakarta Sans variables (next/font/local)
│   │   ├── app/page.tsx        # Analizador
│   │   └── api/qvapay/         # Route handlers de pago: config, checkout, checkout/status, entitlement, webhook
│   ├── middleware.ts           # Cabeceras de seguridad (CSP, nosniff, anti-clickjacking…) en todas las respuestas
│   ├── components/
│   │   ├── landing/            # Navbar, Hero, HeroMock, Features, HowItWorks, Pricing, Faq, CtaBand, Footer
│   │   ├── app/                # Workspace, UploadPanel, SummaryCards, IssuesPanel, PreviewTable, FixesPanel, ExportPanel, UpgradeModal
│   │   ├── billing/            # CheckoutModal (factura QvaPay, espera, confirmación, errores, demo)
│   │   ├── providers/          # PlanProvider (plan activo, entitlement verificado, checkout y demo)
│   │   └── ui/                 # Logo, LanguageSwitcher, Modal
│   ├── i18n/
│   │   ├── config.ts           # Locales, diccionarios, interpolación
│   │   ├── provider.tsx        # Contexto de cliente (useI18n)
│   │   ├── server.ts           # Lectura de la cookie de idioma
│   │   └── dictionaries/       # es.ts (fuente de tipos) y en.ts
│   └── lib/
│       ├── analysis/
│       │   ├── types.ts        # Tipos del dominio
│       │   ├── normalize.ts    # Parseo y normalización (precios, SKU, estados, URLs…)
│       │   ├── schema.ts       # Campos canónicos, sinónimos y detección de columnas
│       │   ├── validate.ts     # Motor de validación -> lista de problemas
│       │   ├── fixes.ts        # Aplicación de correcciones (básicas/avanzadas)
│       │   ├── export.ts       # Plantillas Shopify / WooCommerce / genérica + CSV
│       │   ├── parse.ts        # Matriz -> catálogo, parseo CSV
│       │   ├── parse-file.ts   # Lectura de archivos del usuario (CSV/XLSX)
│       │   └── sample.ts       # Catálogo de ejemplo con errores típicos
│       ├── qvapay/
│       │   ├── server.ts       # Cliente QvaPay (solo servidor): facturas y transacciones
│       │   ├── tokens.ts       # Tokens HMAC de checkout y entitlement (solo servidor)
│       │   ├── types.ts        # Tipos compartidos cliente/servidor
│       │   ├── http.ts         # Validación de JSON, mismo origen y errores sin caché
│       │   └── rate-limit.ts   # Límite de peticiones por IP (checkout, estado, entitlement)
│       ├── plans.ts            # Planes, límites, precios y claves de localStorage
│       ├── format.ts           # Formato de fechas de vigencia del plan
│       └── cn.ts               # Utilidad de clases
├── .env.example                # Variables de QvaPay y firma para desarrollo local
├── .dev.vars.example           # Variables para `wrangler pages dev`
├── next.config.mjs             # React strict + imágenes sin optimizar (Cloudflare Pages)
├── tailwind.config.ts
├── postcss.config.js
├── tsconfig.json
└── package.json
```

---

## Motor de análisis

### Campos canónicos que reconoce

| Campo | Obligatorio | Sinónimos (extracto) |
| --- | --- | --- |
| `sku` | Sí | `SKU`, `Código`, `Referencia`, `Clave`, `Variant SKU`, `Product ID` |
| `title` | Sí | `Nombre`, `Producto`, `Title`, `Name`, `Título` |
| `price` | Sí | `Precio`, `Precio de venta`, `PVP`, `Price`, `Variant Price`, `Regular price` |
| `compareAtPrice` | No | `Precio anterior`, `Precio tachado`, `Precio de lista`, `Compare At Price`, `Old price` |
| `inventory` | No | `Stock`, `Inventario`, `Existencias`, `Cantidad`, `Variant Inventory Qty` |
| `category` | No | `Categoría`, `Tipo de producto`, `Product Type`, `Colección` |
| `description` | No | `Descripción`, `Detalle`, `Body (HTML)`, `Description` |
| `imageUrl` | No | `Imagen`, `URL de imagen`, `Image Src`, `Featured image` |
| `status` | No | `Estado`, `Status`, `Published`, `Publicado` |
| `barcode` | No | `Código de barras`, `EAN`, `UPC`, `GTIN`, `Variant Barcode` |
| `weight` | No | `Peso`, `Peso (kg)`, `Weight`, `Weight (kg)` |

Las columnas no reconocidas se conservan en la vista previa (marcadas como «Sin asignar»).

### Problemas detectados

| Código | Severidad | Corrección |
| --- | --- | --- |
| `missing_required_column` | Error | Manual (falta una columna obligatoria) |
| `duplicate_column` | Advertencia | Básica: renombra la columna (`precio_2`) |
| `bad_column_name` | Advertencia | Básica: normaliza nombres con espacios, acentos o símbolos (`Código de Barras` → `codigo_de_barras`) |
| `empty_row` | Advertencia | Básica: elimina la fila |
| `duplicate_row` | Error | **Avanzada (Pro):** elimina la fila duplicada exacta |
| `empty_sku` | Error | Manual |
| `bad_sku` | Advertencia | Básica: mayúsculas, guiones, sin acentos ni símbolos |
| `duplicate_sku` | Error | **Avanzada (Pro):** elimina la fila repetida (conserva la primera) |
| `empty_title` | Error | Manual |
| `missing_price` | Error | Manual |
| `invalid_price` | Error | Básica si es interpretable (`19,99`, `$ 1.299,00`, `29,90 €` → `19.99`, `1299.00`, `29.90`); si no, manual |
| `price_precision` | Advertencia | Básica: redondea a 2 decimales |
| `negative_price` | Error | Manual |
| `zero_price` | Advertencia | Manual (revisar si es intencionado) |
| `compare_at_invalid` | Advertencia | **Avanzada (Pro):** limpia el valor |
| `compare_at_not_greater` | Advertencia | **Avanzada (Pro):** limpia el valor si no es mayor que el precio |
| `missing_inventory` | Advertencia | **Avanzada (Pro):** asume `0` |
| `invalid_inventory` | Advertencia / Error | Básica si es entero escribible de otra forma (`12.0` → `12`); error manual si es decimal o texto |
| `negative_inventory` | Error | Manual |
| `invalid_url` | Advertencia | Básica si solo falta el protocolo (`cdn…` → `https://cdn…`) |
| `invalid_status` | Advertencia | Básica si es un sinónimo conocido (`activo`, `Publicado` → `active`); si no, manual |
| `invalid_barcode` | Advertencia | Básica si al limpiar espacios/guiones quedan 8–14 dígitos |
| `invalid_weight` | Advertencia | Básica si es un número interpretable (`0.80` → `0.8`) |

Cada problema es un objeto `Issue` con `fixKind` (`cell`, `remove-row`, `rename-column`), `fixValue`, `advanced` y parámetros para su mensaje traducido. Las correcciones nunca mutan la tabla original: devuelven una tabla nueva y se puede deshacer.

Los valores normalizados se aplican siempre en la exportación (por ejemplo, un precio `24,99 €` válido se exporta como `24.99`).

### Convenciones de exportación

- **Shopify:** peso convertido de kg a gramos (`Variant Grams: Weight`), `Published` como `TRUE`/`FALSE`, `Handle` generado a partir del título + SKU y único.
- **WooCommerce:** si existe precio anterior, `Regular price` = precio anterior y `Sale price` = precio de venta; `Published` = `1` (activo), `-1` (borrador) o `0` (archivado); `In stock?` se deduce del inventario.
- **Genérico:** columnas `SKU, Title, Price, Compare At Price, Inventory, Category, Description, Image URL, Status, Barcode, Weight (kg)`.
- CSV con BOM UTF-8 y CRLF para abrirse correctamente en Excel.

---

## Planes (freemium)

| | Gratis | Pro | Business |
| --- | --- | --- | --- |
| Precio | $0 | $9/mes o $86/año | $29/mes o $278/año |
| Productos por archivo | 50 | 5.000 | 25.000 |
| Análisis completo | ✅ | ✅ | ✅ |
| Correcciones básicas | ✅ | ✅ | ✅ |
| Correcciones avanzadas | — | ✅ | ✅ |
| Exportación CSV | ✅ | ✅ | ✅ |
| Exportación Excel (`.xlsx`) | — | ✅ | ✅ |

Los límites viven en `src/lib/plans.ts`.

Si un archivo supera el límite del plan activo se ofrece mejorar al siguiente plan (abre el checkout de QvaPay) o analizar solo las primeras filas permitidas. Los archivos con más de 25.000 productos se rechazan por el límite técnico del procesamiento en navegador.

---

## Pagos con QvaPay

Los planes Pro y Business se pagan con **QvaPay** (saldo QvaPay o criptomonedas). El importe se calcula siempre en el servidor a partir de `src/lib/plans.ts`; el navegador solo envía `{ plan, billing }`.

### Configurar QvaPay

1. Crea una app en <https://www.qvapay.com/dev>. En el formulario de creación usa estos valores:
   - **URL de la aplicación:** `https://catalogfix-2dw.pages.dev/`
   - **Descripción:** `CatalogFix: analiza, corrige y exporta catálogos CSV/Excel listos para importar en Shopify y WooCommerce. Planes Pro y Business (prepago de 30 o 365 días).`
   - **URL Callback (Webhook):** `https://catalogfix-2dw.pages.dev/api/qvapay/webhook` (QvaPay exige el campo, pero CatalogFix no usa webhooks: el pago se verifica consultando la transacción real).
   - **URL de Éxito:** `https://catalogfix-2dw.pages.dev/app`
   - **URL de Cancelación:** `https://catalogfix-2dw.pages.dev/app`
2. Copia el `app-id` y el `app-secret` que te da QvaPay. En producción (Cloudflare Pages → proyecto `catalogfix` → Settings → Variables and Secrets) añade `QVAPAY_APP_ID` y `QVAPAY_APP_SECRET` como secretos; en local, copia `.env.example` a `.env.local` y rellena:

```bash
QVAPAY_APP_ID=tu_app_id
QVAPAY_APP_SECRET=tu_app_secret
# Clave estable para firmar licencias (recomendado). Si falta, se deriva de QVAPAY_APP_SECRET.
ENTITLEMENT_SECRET=una_cadena_larga_y_aleatoria
# Opcional: solo para pruebas con un QvaPay simulado
# QVAPAY_API_BASE_URL=https://api.qvapay.com
```

3. Reinicia `npm run dev` (o el servidor de producción) y comprueba que `GET /api/qvapay/config` responde `{ "qvapayEnabled": true, "demoEnabled": false }`.

Sin `QVAPAY_APP_ID` ni `QVAPAY_APP_SECRET` no se pueden crear facturas (`503 payments_not_configured`) y se activa el modo demo como respaldo. La app de QvaPay debe estar activa y autorizada para crear facturas.

### Flujo de pago

| Ruta | Método | Qué hace |
| --- | --- | --- |
| `/api/qvapay/config` | `GET` | Indica si QvaPay está configurado y si el modo demo está permitido. |
| `/api/qvapay/checkout` | `POST` | Valida `{ plan, billing }`, crea la factura en QvaPay (`POST /v2/create_invoice`) con importe y `remote_id` propios y devuelve `payUrl` + `checkoutToken` firmado (HMAC-SHA256, 7 días). |
| `/api/qvapay/checkout/status` | `POST` | Con el `checkoutToken`, consulta la transacción real en QvaPay (`POST /v2/transactions/{uuid}`). Solo si `status === "paid"`, el importe y el `remote_id` coinciden con los del token, emite un **entitlement** firmado. |
| `/api/qvapay/entitlement` | `POST` | Verifica firma y caducidad del entitlement guardado en el navegador. |
| `/api/qvapay/webhook` | `POST` / `GET` | Callback exigido por QvaPay al crear la app. No activa planes ni procesa el cuerpo: solo confirma la recepción (204). El pago se sigue verificando por consulta a QvaPay. |

1. El usuario pulsa «Elegir Pro/Business» (landing) o «Mejorar plan» / una función bloqueada (app). Se abre el modal de checkout, que crea la factura.
2. «Pagar con QvaPay» abre `https://www.qvapay.com/pay/{uuid}` en otra pestaña. El modal sondea el estado cada 5 s mientras la factura siga pendiente.
3. Cuando QvaPay confirma el pago, el servidor emite el entitlement; el cliente lo guarda en `localStorage` (`catalogfix:entitlement`) y el plan queda activo al instante. La espera continúa en segundo plano aunque se cierre el modal, y al recargar la página el entitlement se vuelve a verificar contra el servidor.

Detalles importantes:

- **Los eventos del navegador no se usan como prueba de pago.** La única fuente de verdad es la consulta al servidor de QvaPay. No hay webhook: el sondeo periódico cubre el MVP sin base de datos.
- La factura de QvaPay caduca a los 30 minutos; si sigue pendiente pasado ese tiempo se trata como `expired`. El botón «Generar nuevo enlace» crea otra factura.
- Los planes son **prepago**: 30 días (mensual) o 365 días (anual) contados desde la creación de la factura. No hay renovación automática ni reembolsos integrados. El precio anual se cobra completo ($86 Pro, $278 Business); la landing muestra su equivalente mensual.
- La activación es **por navegador** (no hay cuentas ni base de datos). Si se borra el almacenamiento o se cambia de dispositivo, hay que volver a pagar; para multidispositivo haría falta autenticación + base de datos.
- Cambiar `ENTITLEMENT_SECRET` (o `QVAPAY_APP_SECRET` si se usa el secreto derivado) invalida las licencias ya emitidas.
- Límite de QvaPay: 120 peticiones/minuto por app. Ante un `429` la UI muestra «demasiadas solicitudes» y permite reintentar.
- **Estado:** el flujo está verificado de extremo a extremo contra un QvaPay simulado (`scripts/test-billing.mjs`). Contra la API real de QvaPay se ha comprobado la creación de factura y la consulta de una factura pendiente; la transición `paid → activar plan` solo se ha recorrido contra el simulador. Antes de cobrar en producción, haz una compra real de prueba.

### Seguridad de la integración de pagos

- **El precio y el identificador de compra se calculan siempre en el servidor** (`src/lib/plans.ts` y `crypto.randomUUID()`); cualquier `amount`, `price`, `products` o `remote_id` que envíe el cliente se ignora.
- **Solo se activa un plan si QvaPay confirma `status: "paid"`** al consultar la transacción real, y el importe, `remote_id` y `uuid` deben coincidir exactamente con los del checkout firmado. El webhook no procesa pagos.
- **Tokens firmados con HMAC-SHA256** (Web Crypto, comparación en tiempo constante) y `typ` obligatorio: un token de checkout no sirve como entitlement ni al revés. La caducidad del entitlement se calcula desde la creación de la factura, por lo que reconsultar una compra pagada no lo renueva.
- **Rutas de pago endurecidas**: solo aceptan `Content-Type: application/json`, rechazan peticiones de otro origen (`Origin`/`Sec-Fetch-Site`), limitan el cuerpo a 4 KB y aplican un límite de peticiones por IP (`src/lib/qvapay/rate-limit.ts`: checkout 20/10 min, estado y entitlement 120/min, con `429` + `Retry-After`). El límite es por isolate de Cloudflare (best-effort); para un límite distribuido haría falta KV/Durable Objects o una regla de WAF.
- **Cabeceras de seguridad** (`src/middleware.ts` + `public/_headers`): CSP sin scripts de terceros, `X-Content-Type-Options`, `X-Frame-Options: DENY` + `frame-ancestors 'none'` (anti-clickjacking), `Referrer-Policy`, `Permissions-Policy`, `Cross-Origin-Opener-Policy` y HSTS. `X-Powered-By` desactivado.
- **Secretos**: `QVAPAY_APP_ID`, `QVAPAY_APP_SECRET` y `ENTITLEMENT_SECRET` solo existen como secretos del servidor (Cloudflare Pages); nunca llegan al navegador. Los errores de la API devuelven códigos genéricos sin detalles internos.
- **Pruebas**: `npm run test:billing` (20 pruebas del flujo de pago) y `npm run test:security` (12 pruebas de cabeceras, CORS, `text/plain`, cuerpos enormes, precio manipulado, tokens falsos y límites de peticiones).

Límites conocidos (por diseño, al no haber cuentas ni servidor de catálogos): la licencia vive en `localStorage` y el procesamiento de archivos ocurre en el navegador, así que una persona con conocimientos técnicos podría manipular el código del cliente o copiar su token a otro navegador. Los límites de peticiones son por isolate. Para cerrar esas brechas haría falta autenticación con base de datos y procesamiento en servidor.

### Modo demo (respaldo sin credenciales)

Solo se ofrece cuando **no** hay credenciales de QvaPay: `GET /api/qvapay/config` devuelve `demoEnabled: true`, el modal ofrece «Activar {plan} (demo)» y la elección se guarda en `localStorage` (`catalogfix:demo-plan`; la clave antigua `catalogfix:demo-pro` se migra). No se realiza ningún cargo ni se pide factura a QvaPay. Se puede forzar con `CATALOGFIX_DEMO_MODE=1` o desactivar con `CATALOGFIX_DEMO_MODE=0` (recomendado en producción si no se usa QvaPay). Los entitlements reales nunca se pueden sustituir por demo.

---

## Despliegue (GitHub + Cloudflare Pages)

El repositorio está publicado en GitHub (**https://github.com/Dario5045/CatalogFix**) y la app se despliega en **Cloudflare Pages** con `@cloudflare/next-on-pages`, que adapta Next.js (App Router) al runtime Edge de Cloudflare.

- **URL de producción:** <https://catalogfix-2dw.pages.dev>
- **Proyecto de Pages:** `catalogfix` (`df5340ea97e14a3d5df8fae9f35b6b69`)

### Cómo se despliega

El workflow [`.github/workflows/deploy-cloudflare.yml`](.github/workflows/deploy-cloudflare.yml) se ejecuta en cada `push` a `main` (y a mano con *Run workflow*):

1. `npm install`, `npm run typecheck`, `npm run test:engine`, `npm run build`, `npm run test:billing` (20 pruebas de integración del pago contra un QvaPay simulado) y `npm run test:security` (12 pruebas de seguridad). Se usa `npm install` (no `npm ci`) porque el lockfile se generó en Windows y no incluye algunos paquetes opcionales de otras plataformas; el runner resuelve los que necesita Linux.
2. Ejecuta `npx --yes --package=@cloudflare/next-on-pages@1.13.15 --package=vercel@47.0.4 next-on-pages`, que genera `.vercel/output/static` con las funciones Edge. Las herramientas se ejecutan desde la caché de `npx` (fuera de `node_modules`), porque el `vercel build` interno hace su propio `npm install` y eliminaría paquetes instalados solo para el build.
3. Publica con `npx --yes wrangler@4.177.0 pages deploy .vercel/output/static --project-name=catalogfix --branch=main`.

Secretos del repositorio (GitHub → Settings → Secrets and variables → Actions):

| Secreto | Valor |
| --- | --- |
| `CLOUDFLARE_API_TOKEN` | Token de API con el permiso **Account → Cloudflare Pages → Edit** (y *Account Settings Read*). |
| `CLOUDFLARE_ACCOUNT_ID` | `df5340ea97e14a3d5df8fae9f35b6b69` |

### Requisitos del proyecto para Cloudflare

- Todas las páginas y route handlers exportan `runtime = 'edge'` (`src/app/layout.tsx`, `src/app/page.tsx`, `src/app/app/page.tsx`, `src/app/not-found.tsx` y `src/app/api/qvapay/*/route.ts`). No se usa ningún módulo de Node.js (`node:crypto`, `fs`…): la firma de tokens usa Web Crypto (`crypto.subtle`) y `crypto.randomUUID()`.
- `next.config.mjs` desactiva la optimización de imágenes (`images.unoptimized`), porque Cloudflare Pages sirve los archivos de `/public` directamente.
- Las fuentes (Inter y Plus Jakarta Sans, variables) se alojan en `src/app/fonts/` con `next/font/local`: el build no descarga nada de Google Fonts.
- El proyecto de Pages tiene el flag de compatibilidad **`nodejs_compat`** activado en Production y Preview.

### Variables de entorno en Cloudflare Pages

Se configuran en **Workers & Pages → catalogfix → Settings → Variables and Secrets** (Production y Preview), no en `.env.local`:

| Variable | Tipo | Descripción |
| --- | --- | --- |
| `NEXT_PUBLIC_SITE_URL` | Texto | `https://catalogfix-2dw.pages.dev` |
| `ENTITLEMENT_SECRET` | Secreto | Clave aleatoria de 32 bytes para firmar los entitlements. |
| `QVAPAY_APP_ID` / `QVAPAY_APP_SECRET` | Secreto | Credenciales de tu app en <https://www.qvapay.com/dev>. Sin ellas el sitio funciona en modo demo. |
| `CATALOGFIX_DEMO_MODE` | Texto (opcional) | `0` para desactivar el modo demo; por defecto solo se activa si faltan las credenciales de QvaPay. |

Los cambios en variables de entorno requieren un nuevo despliegue (push o *Run workflow*) para aplicarse a las funciones.

### Desplegar desde tu equipo (alternativa)

```bash
npm run pages:build      # npx @cloudflare/next-on-pages (genera .vercel/output/static)
npm run pages:deploy     # npx wrangler pages deploy (necesita CLOUDFLARE_API_TOKEN y CLOUDFLARE_ACCOUNT_ID)
```

`pages:build` y `pages:deploy` descargan las herramientas con `npx` la primera vez. Para probar el build de Pages en local con los bindings de Cloudflare: crea `.dev.vars` (no se sube a Git) con las mismas variables que en el panel y ejecuta `wrangler pages dev .vercel/output/static --compatibility-flag=nodejs_compat`.

> **Importante:** las variables de entorno de Cloudflare Pages no se leen de `.env.local`; hay que configurarlas en el panel del proyecto. Sin `QVAPAY_APP_ID`/`QVAPAY_APP_SECRET` el sitio desplegado funciona en modo demo. En Cloudflare Pages las funciones Edge tienen un límite de tamaño y de tiempo de CPU; el análisis de catálogos ocurre íntegramente en el navegador, así que las funciones solo hacen peticiones a QvaPay.

---

## Internacionalización

- Diccionarios tipados: `src/i18n/dictionaries/es.ts` define la forma `Dictionary`; `en.ts` debe cumplirla (TypeScript avisa si falta una clave).
- Los mensajes de problemas usan plantillas con parámetros: `"{sku} duplicado en la fila {firstRow}"`.
- El idioma activo se guarda en la cookie `catalogfix_locale` y se lee en el servidor (`src/i18n/server.ts`), por lo que el HTML se renderiza en el idioma correcto.
- Para añadir un idioma: crea su diccionario, añádelo a `dictionaries` en `src/i18n/config.ts` y agrégalo a `locales`.

---

## Pruebas

```bash
npm run test:engine
```

Cubren normalización y parseo de valores, detección de columnas (incluidas plantillas de Shopify y WooCommerce), cada regla de validación, correcciones básicas y avanzadas, inmutabilidad, el flujo completo con el catálogo de ejemplo y la exportación a las tres plataformas.

```bash
npm run build && npm run test:billing
```

`test:billing` levanta un QvaPay simulado, arranca el build en los puertos 3100 y 3101 y comprueba: configuración, validación del checkout, importe fijado en servidor, sondeo pendiente, rechazo por importe incorrecto, manipulación de tokens, emisión y verificación de entitlements (30/365 días), cancelación, rate limit y comportamiento sin credenciales.

```bash
npm run build && npm run test:security
```

`test:security` arranca el build en el puerto 3102 contra un QvaPay simulado en el 3998 y comprueba: cabeceras de seguridad (CSP, `nosniff`, anti-clickjacking, HSTS…), ausencia de CORS y de fuga de secretos, rechazo de `text/plain` y de peticiones de otro origen, límite de tamaño y JSON inválido, que el importe y el `remote_id` se fijan en el servidor aunque el cliente los manipule, límites de peticiones por IP (checkout y estado), tokens falsos y que el webhook no procesa pagos. Los puertos 3102 y 3998 deben estar libres.

---

## Próximos pasos (roadmap)

- Autenticación y sincronización del plan con una base de datos (Supabase, Clerk…) para licencias multidispositivo y webhooks de QvaPay.
- Renovación y gestión de suscripciones desde la app.
- Procesamiento en *web worker* y por lotes para catálogos muy grandes.
- Plantillas personalizadas de columnas y procesamiento de varios archivos a la vez.
- Historial de archivos analizados e informes exportables (PDF/CSV de incidencias).
- Más plataformas (PrestaShop, Magento, Amazon…).

---

## Notas técnicas

- Todo el análisis de catálogos ocurre en el navegador. Las únicas API routes (`src/app/api/qvapay/*`) gestionan el pago: no reciben archivos ni los almacenan.
- Los secretos de QvaPay y la clave de firma solo se leen en el servidor (`src/lib/qvapay/*`); nunca se incluyen en el bundle del cliente.
- Las librerías de Excel se cargan de forma diferida solo cuando se lee un `.xlsx` o se exporta en Excel.
- `read-excel-file` v9 devuelve un arreglo de hojas; se usa la primera.
- `write-excel-file` v4 devuelve un objeto con `toBlob()` / `toFile()`; se usa `toBlob()` + descarga con `URL.createObjectURL`.
- El motor (`src/lib/analysis/*`) no depende del navegador salvo `parse-file.ts`, `downloadCsv`/`downloadBlob` y el import dinámico de Excel.
