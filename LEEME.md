# Radar de valor · app para el móvil

App propia (no necesita Claude) con el panel de acciones del S&P 500 y un botón **Actualizar** que recalcula los datos cuando quieras. Funciona gratis con una cuenta de GitHub:

- **GitHub Pages** aloja la app en `https://TU-USUARIO.github.io/radar-valor/`.
- **GitHub Actions** recalcula las 503 compañías cada mañana (martes a sábado, 7:30 en Madrid) y cada vez que pulsas Actualizar.

Hazlo desde el ordenador (unos 10 minutos); al final se instala en el móvil.

## 1. Crea el repositorio

1. Crea una cuenta gratis en https://github.com si no la tienes.
2. Arriba a la derecha, **+ > New repository**. Nombre: `radar-valor`. Marca **Public** (las páginas gratis necesitan repositorio público; solo contiene datos públicos de bolsa, nunca tu token). Pulsa **Create repository**.

## 2. Sube los archivos

1. Descomprime `radar-valor-app.zip`.
2. En el repositorio, pulsa **uploading an existing file** (o **Add file > Upload files**).
3. Arrastra **todo el contenido** de la carpeta descomprimida (las carpetas `.github`, `data` e `icons` y todos los archivos). Pulsa **Commit changes**.
4. Comprueba que aparece la carpeta `.github`. Si no se ha subido: **Add file > Create new file**, escribe como nombre `.github/workflows/actualizar.yml`, pega el contenido de ese archivo del zip y pulsa **Commit changes**.

## 3. Activa la página

1. **Settings > Pages**. En **Source** elige **GitHub Actions**.
2. Ve a la pestaña **Actions**, abre **Actualizar datos** y pulsa **Run workflow** > **Run workflow**. Tarda unos 5 minutos: recalcula los datos y publica la app.
3. Cuando termine en verde, la app está en `https://TU-USUARIO.github.io/radar-valor/`.

## 4. Crea el token para el botón Actualizar

1. En GitHub: tu foto > **Settings > Developer settings > Personal access tokens > Fine-grained tokens > Generate new token**.
2. Nombre: `radar-valor`. Caducidad: la que prefieras (hasta 1 año).
3. **Repository access > Only select repositories >** `radar-valor`.
4. **Permissions > Repository permissions**: **Actions: Read and write** y **Contents: Read-only**.
5. **Generate token** y copia el código (empieza por `github_pat_`). Solo se muestra una vez.

## 5. Instálala en el móvil

1. Abre `https://TU-USUARIO.github.io/radar-valor/` en el móvil.
   - iPhone (Safari): botón Compartir > **Añadir a pantalla de inicio**.
   - Android (Chrome): menú ⋮ > **Instalar aplicación** o **Añadir a pantalla de inicio**.
2. Abre la app desde el icono, pulsa **⚙**, pega el token y **Guardar**. El token se queda solo en tu móvil.
3. Pulsa **Actualizar** cuando quieras: en unos 5 minutos aparecen los datos nuevos. Puedes salir de la app mientras tanto; al volver se cargan solos.

## Aviso diario en el móvil (opcional)

1. Instala la app gratuita **ntfy** (App Store / Google Play) y suscríbete a un tema con un nombre difícil de adivinar, por ejemplo `radar-valor-david-8k3q`.
2. En GitHub: **Settings > Secrets and variables > Actions > New repository secret**. Nombre `NTFY_TOPIC`, valor el nombre del tema.
3. Desde entonces, cada actualización te manda el resumen de baratas al móvil.

## Qué hace cada archivo

- `index.html`, `app.css`, `estilo.css`, `motor.js`, `panel.js`: la app.
- `manifest.webmanifest`, `sw.js`, `icons/`: para instalarla y abrirla sin conexión.
- `actualizar.py`: el cálculo (Yahoo Finance).
- `data/`: los datos que muestra la app; los reescribe cada actualización.
- `.github/workflows/actualizar.yml`: la actualización diaria y la del botón.

Los comentarios de «por qué ha bajado» se conservan, pero las acciones nuevas que entren en avisos aparecen sin comentario: se los puedes pedir a Claude. Nada de esto es una recomendación de compra.
