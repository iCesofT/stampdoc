# StampDoc

Marcas de agua únicas para fotos de documentos de identidad. Las imágenes se procesan solo en el navegador y nunca se suben; solo se guarda el registro del envío (ID, fecha, destinatario, motivo, texto, estilo, nombres de archivo), en el servidor o en el propio navegador según la versión.

Flujo: subir o fotografiar → recorte con detección automática y enderezado de perspectiva (OpenCV.js) → marca de agua (tamaño y color) → descarga de JPG con ID único.

## Dos versiones

Mismo código, dos modos (`public/config.js` → `MODE`):

| | Web | Completa |
|---|---|---|
| Qué hace | Marca imágenes 100 % en el navegador | Marca y registra cada envío |
| Servidor | Ninguno (sitio estático) | Node + SQLite |
| Dónde se guarda el registro | `localStorage` del navegador | SQLite en el servidor |
| Pantalla Registro (buscar, editar, borrar) | No | Sí |
| Exportar CSV | Sí (botón en Marcar) | Sí (pestaña Registro) |
| Campos Destinatario y Motivo | Sí | Sí |
| Despliegue | `dist-web/` en cualquier hosting estático | Docker (ver abajo) |

### Versión web

```bash
npm install
npm run build:web
```

Genera `dist-web/` (front + OpenCV, sin `registry.js` ni API). Sírvela con cualquier servidor estático, p. ej. `npx serve dist-web`, o súbela a GitHub Pages/Netlify/nginx. La cámara en móvil exige HTTPS (salvo `localhost`). El registro se guarda solo en el navegador de cada usuario (`localStorage`, clave `stampdoc.registro`): si borra los datos del sitio se pierde y no se comparte entre dispositivos. Exporta el CSV para conservarlo.

### Versión completa

```bash
docker compose up -d --build
```

Abre `http://localhost:3500` (puerto definido en `docker-compose.yml`). Desde el móvil (misma wifi): `http://<ip-del-equipo>:3500`.

Sin Docker: `npm install && npm start` (Node 26, puerto 3000).

## Datos (versión completa)

El registro vive en el volumen `stampdoc-data` (`/app/data/stampdoc.db`). `docker compose down -v` lo borra: exporta antes el CSV desde la pestaña Registro.

## Tests

```bash
npm test
```

## Seguridad del contenedor

Corre como usuario `node` (no root), con sistema de ficheros de solo lectura (solo escribe en el volumen), sin capabilities y con `no-new-privileges`. Si tenías un volumen creado antes de este cambio (propiedad de root), repara permisos una vez:

```bash
docker compose down
docker run --rm -v stampdoc_stampdoc-data:/data node:26-slim chown -R node:node /data
docker compose up -d
```

## Licencia

[AGPL-3.0](LICENSE)
