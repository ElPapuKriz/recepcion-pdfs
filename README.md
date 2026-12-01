# ElKrizKut

Aplicación web para cargar varios PDF de una sola vez, separar cada página, revisar la vista ampliada, girar páginas o documentos completos y descargar las páginas seleccionadas en un ZIP.

## Requisitos

- Node.js `22.22.0` o superior.
- npm.

## Instalación

```bash
npm install
npm run dev
```

Abre la dirección local que muestre Vite.

## Uso

### Modo Unir

1. Selecciona **Unir** en el selector de modo superior.
2. Carga varios PDF. Se combinarán en el orden de la lista; puedes cambiarlo con las flechas y girar cada documento.
3. Revisa todas las páginas juntas en una sola galería y ajusta los giros si hace falta.
4. Pulsa **Unir y descargar PDF** para descargar directamente el documento combinado.

El archivo combinado sigue el formato `CC_IE-YYMM-1.pdf`, donde `YY` son los dos últimos dígitos del año y `MM` el mes actual. Todas las páginas se muestran juntas en una sola galería antes de unirlas. Si cambias de modo con documentos cargados, la aplicación pide confirmación y limpia el lote actual.

### Carpetas de salida

Cada página seleccionada se convierte en un PDF independiente dentro de su propia carpeta. El número IE se genera automáticamente y se reinicia por mes. El código OS se configura de forma opcional con un botón independiente para cada PDF cargado; ese mismo OS se aplica a todas sus páginas. Si se deja vacío, la carpeta conserva el formato `IE-YYMM-N OS-YY-`. El archivo dentro de cada carpeta se llama `CC_IE-YYMM-N.pdf` y reutiliza el mismo correlativo IE.

1. Arrastra varios PDF juntos al recuadro superior o selecciónalos con el botón.
2. ElKrizKut cuenta las páginas y las muestra progresivamente, agrupadas por documento.
3. Las páginas aparecen primero con una tarjeta de respaldo; después se generan las miniaturas. Si PDF.js falla o tarda más de 15 segundos en abrir el archivo, la carga principal continúa y la vista ampliada usa el visor PDF integrado del navegador.
4. Pulsa la miniatura para abrir la vista ampliada de esa página.
5. Usa el círculo verde/rojo para incluir o excluir la página del ZIP.
6. Usa **Girar todas 90°** en el grupo de un documento, **Girar todos 90°** para rotar todos los documentos cargados, o **Girar** para modificar una sola página.
7. Pulsa **Descargar ZIP** para obtener una carpeta y un PDF individual por cada página seleccionada.

La carga múltiple funciona tanto desde el selector de archivos como mediante arrastrar y soltar. Las páginas aparecen conforme se procesan; si falla una miniatura, se conserva la página y se intenta mostrar con el visor PDF del navegador. Si un archivo no se puede leer, los demás se siguen procesando.

## Comprobar compilación

```bash
npm run build
npm run preview
```

## Tecnologías

- React 19.3 + TypeScript 7.
- Vite 8.
- Tailwind CSS 4.
- React Router 8.
- PDF.js (`pdfjs-dist`) para leer y mostrar páginas.
- `pdf-lib` para crear los PDF individuales y aplicar rotaciones.
- JSZip para generar el archivo ZIP.

## Estructura del código

- `src/pages/HomePage.tsx` conecta los hooks y componentes de la pantalla.
- `src/hooks/usePdfPages.ts` maneja páginas, selección y vistas previas; `usePdfSources.ts` maneja documentos, giros y OS.
- `src/hooks/usePdfUpload.ts`, `usePdfExport.ts` y `useWorkspaceMode.ts` gestionan carga, exportación y cambio de modo por separado.
- `src/components/SplitWorkspace.tsx` y `MergeWorkspace.tsx` presentan cada modo.
- `src/lib/pdfUpload.ts` coordina la carga; `pdfFileLoader.ts` lee el documento y `pdfThumbnailGenerator.ts` prepara las miniaturas.
- `src/lib/pdfOutput.ts` elige el generador de salida y `downloadBlob.ts` inicia la descarga del archivo.

## Privacidad

El procesamiento ocurre localmente en el navegador. Los archivos no se suben a un servidor. En documentos grandes, el uso de memoria del navegador puede aumentar porque los archivos y sus miniaturas se conservan durante el trabajo.


### Rotación

- **Girar páginas 90°** aplica una rotación a todas las páginas del documento original.
- **Girar todos 90°** aplica una rotación a todos los documentos cargados.
- El giro es inmediato y no depende del generador de miniaturas de PDF.js.
- La rotación individual de una página se conserva y se suma a la rotación de su documento.
- Los cambios se aplican a los PDF de salida.
