# StampDoc: dos versiones (web y completa) — diseño corto

## Intención
Ofrecer una versión **web** que solo marca imágenes en el navegador (sin servidor, sin registro) y mantener la versión **completa** con registro. Un solo código fuente.

## Objetivos
- Web: sitio 100 % estático, desplegable en cualquier hosting estático. Nada sale del navegador.
- Completa: comportamiento actual intacto.

## No objetivos
- (Revisado) La versión web guarda un registro mínimo en localStorage solo para exportar CSV; no hay pantalla de registro.
- No se duplica el código en dos carpetas.

## Enfoques considerados
1. **Sitio estático generado por build (elegido por el usuario).** Un script copia `public/` y OpenCV a `dist-web/` con modo `web`. Cuesta un script pequeño; no hay nada en servidor.
2. Mismo servidor Node con `MODE=web|full`. Descartado: la versión web seguiría necesitando Node.

## Diseño
- `public/config.js` exporta `MODE = 'full'`. Es la única diferencia entre versiones.
- `scripts/build-web.js` (Node, sin dependencias nuevas): copia `public/` a `dist-web/`, sustituye `config.js` por `MODE = 'web'`, copia `node_modules/@techstark/opencv-js/dist/opencv.js` a `dist-web/vendor/` y borra `registry.js`.
- `app.js`: en modo web no importa `registry.js` (import dinámico solo en `full`), oculta nav y sección Registro.
- `mark.js`: en modo web no llama a `/api/envios`; genera el ID en local, renderiza y ofrece las descargas. Se ocultan los campos Destinatario y Motivo (solo alimentan el registro) y el botón dice «Generar». Texto visible: «En esta versión no se guarda ningún registro».
- `package.json`: script `build:web`.
- `Dockerfile`/`docker-compose.yml`: sin cambios (siguen siendo la versión completa). README documenta ambas.
- Prueba: test de `build-web` que comprueba `dist-web/` (sin `registry.js`, `config.js` en `web`, `vendor/opencv.js` presente).

## Decisiones mías (revisables)
- Destinatario y Motivo se piden también en web, porque alimentan el CSV local.
- El ID sigue generándose en local (sin comprobación de duplicados, probabilidad despreciable).
- `dist-web/` va a `.gitignore`.
