# Radar de valor · S&P 500

App para Android con las acciones del S&P 500 por sectores: PER y PER forward, comparación con su propia historia y con su sector, avisos de acciones baratas con estilo Warren Buffett, por qué ha bajado cada una, analistas, dividendo, próximos resultados y compras de directivos.

## Descargar la app

Desde el móvil Android abre:

**https://github.com/davillascorral/radar-valor/releases/latest/download/radar-valor.apk**

1. Descarga el archivo y ábrelo.
2. Si Android lo pide, permite **instalar apps desconocidas** para el navegador (Chrome) y vuelve atrás.
3. Pulsa **Instalar**. Si aparece un aviso de Play Protect, elige **Instalar de todas formas**: la app no está en Google Play, pero el código está entero en este repositorio.

Las versiones nuevas se instalan igual, encima de la anterior.

## Datos

- Se recalculan solos de martes a sábado a las 7:30 (hora de Madrid) con `.github/workflows/actualizar.yml`, que ejecuta `actualizar.py` con datos de Yahoo Finance y guarda el resultado en `data/`.
- La app lee siempre los últimos datos de este repositorio.

## Botón «Actualizar»

Sin configurar nada, el botón recarga los últimos datos publicados. Para que además recalcule todo al momento (unos 5 minutos):

1. En GitHub: tu foto > **Settings > Developer settings > Personal access tokens > Fine-grained tokens > Generate new token**.
2. **Repository access > Only select repositories >** `radar-valor`.
3. **Permissions > Repository permissions**: **Actions: Read and write** y **Contents: Read-only**.
4. Genera el token, cópialo y pégalo en la app en **⚙ Ajustes**. Se guarda solo en tu móvil.

## Aviso diario en el móvil (opcional)

1. Instala la app gratuita **ntfy** y suscríbete a un tema con un nombre difícil de adivinar.
2. En este repositorio: **Settings > Secrets and variables > Actions > New repository secret**, nombre `NTFY_TOPIC`, valor el nombre del tema.

## Contenido

- `index.html`, `app.css`, `estilo.css`, `motor.js`, `panel.js`, `d3.min.js`: la app (también funciona en un navegador).
- `android/`: el proyecto Android que la empaqueta; `.github/workflows/app-android.yml` la construye y la publica en *Releases*.
- `actualizar.py` y `data/`: el cálculo y los datos.

Nada de esto es una recomendación de compra.
