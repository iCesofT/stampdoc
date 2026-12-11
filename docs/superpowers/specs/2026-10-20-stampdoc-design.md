# StampDoc — marcas de agua únicas para documentos de identidad (diseño)

Fecha: 2026-10-20

## Intención y por qué

El usuario (uso personal, familia) envía fotos de DNI/pasaporte (anverso y reverso) a terceros, p. ej. un concesionario para pedir financiación. Quiere que cada copia enviada lleve una marca de agua visible con un texto propio y un identificador único, y llevar un registro de qué se envió a quién y por qué, para poder rastrear el origen de una copia filtrada.

## Objetivos

- Marcar varias imágenes a la vez (anverso y reverso en el mismo envío).
- Procesado de imagen 100 % en el navegador: las imágenes nunca llegan al servidor.
- Elegir estilo de marca en cada envío (ver abajo), con vista previa en vivo antes de descargar.
- ID único por envío, visible en la marca. Cada imagen del envío lleva el ID con sufijo (`-1`, `-2`…), de modo que cada imagen es única. *(Decisión del builder-lado/diseñador, no confirmada por el usuario en detalle.)*
- Registro compartido entre móvil y ordenador, persistido en un servidor local.
- Se pueden descargar las imágenes ya marcadas (individualmente; ZIP del envío es opcional del builder).

## No objetivos (por ahora)

- PDFs (el usuario decidió dejarlos fuera de esta fase).
- Acceso desde internet, cuentas de usuario, login.
- Guardar las imágenes (original o marcada) en servidor.
- Multi-tenant / producto para terceros.

## Anti-objetivos (fallaría aunque funcione)

- Cualquier subida de imágenes a un servidor o tercero.
- Marca fácil de quitar sin dejar rastro (no usar solo una banda recortable como única marca; ver estilos).
- Perder el registro al reiniciar contenedores.

## Restricciones

- Se ejecuta con `docker-compose` en el equipo del usuario; el móvil accede por la wifi de casa vía `http://<ip>:puerto`. Sin HTTPS (por tanto no usar `getUserMedia`; la foto se obtiene con `<input type=file accept=image/* capture>`).
- Un contenedor: sirve la página estática y una API pequeña. SQLite en un volumen Docker. *(Decisión de diseño, no preguntada: el usuario aceptó "app local con docker-compose y una bbdd pequeña"; SQLite sobre Postgres es propuesta mía.)*
- Sin autenticación (red doméstica) *(suposición, no confirmada explícitamente)*.
- Idioma de la interfaz: español.

## Funcionalidad

### Pantalla "Marcar"

1. Seleccionar/arrastrar varias imágenes.
2. Campos: **destinatario**, **motivo**, **texto de la marca** (los tres obligatorios).
3. Elegir **estilo** en cada envío (nunca fijo globalmente):
   - **A · Mosaico diagonal**: texto + fecha + ID repetidos en diagonal por toda la imagen.
   - **B · Texto central + banda ID**: texto y ID en grande, centrados e inclinados, y una banda inferior con el ID.
   - **C · Mosaico fino + ID grande**: mosaico denso del texto y el ID grande en el centro.
   Los mockups visuales aprobados como referencia están en `.superpowers/brainstorm/*/content/watermark-style-v2.html`.
4. Vista previa en vivo con el estilo elegido.
5. "Generar y registrar": crea el ID, escribe el registro en el servidor y habilita la descarga de las imágenes marcadas.

### Pantalla "Registro"

- Opción de menú separada.
- Búsqueda por **ID**, **destinatario** o **motivo**.
- Listado **paginado**, con tamaño de página seleccionable: **5, 10, 20, 50**.
- Columnas mínimas: ID, fecha, destinatario, motivo, nº de imágenes (más texto de la marca y estilo si caben).

- **Editar y borrar (pedido por el usuario):** en cada fila se puede editar **destinatario** y **motivo**, y borrar el registro. El ID, la fecha, el texto de la marca y el estilo no se editan (reflejan lo ya impreso en las imágenes). Borrar pide confirmación y es definitivo.

### Datos del registro

ID de envío, fecha/hora, destinatario, motivo, texto de la marca, estilo, nombres de archivo / nº de imágenes. Nunca el contenido de las imágenes.

## Decisiones del diseñador (a revisar por el usuario)

- **Orden y fallo:** primero se escribe el registro en el servidor; solo si tiene éxito se habilita la descarga. Si la API falla (servidor caído, móvil fuera de la wifi) se muestra el error y no hay descarga ni cola offline. Así ninguna copia sale sin registro.
- **Editable (confirmado por el usuario):** el registro admite editar destinatario/motivo y borrar; el campo "texto de la marca" queda fijo (supuesto mío).
- **Regenerar = nuevo envío:** cada pulsación de "Generar y registrar" crea un ID y un registro nuevos. Cambiar estilo/texto antes de pulsar solo afecta a la vista previa.
- **Registro por envío:** una fila por envío con el nº y nombres de las imágenes. Las imágenes se numeran por orden de selección (`-1`, `-2`…). La búsqueda por ID coincide con el ID base y con el ID con sufijo.
- **Copia de seguridad:** botón de exportar el registro a CSV en la pantalla Registro.
- **Marca solo visible:** sin marca forense/invisible. Debe cubrir toda la imagen (estilos A y C) con buen contraste sobre zonas claras y oscuras.
- **EXIF:** las imágenes de salida se regeneran desde un canvas, por lo que no conservan EXIF (GPS, dispositivo).
- **Fecha en la marca:** `dd/mm/aaaa` según la fecha local del navegador; el registro guarda fecha y hora en ISO.

## Qué queda al builder

Stack concreto (lenguaje del backend, framework front, librerías), formato exacto del ID (aleatorio, legible, sin colisiones; p. ej. 8–10 caracteres Base32 sin ambiguos), formato y calidad de salida de imagen, ZIP de descarga, orden y filtros por defecto del registro, estructura del repo y tests.
