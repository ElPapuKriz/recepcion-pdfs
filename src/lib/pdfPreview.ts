import {
  GlobalWorkerOptions,
  getDocument,
  type PDFDocumentProxy,
} from "pdfjs-dist";
import workerUrl from "pdfjs-dist/build/pdf.worker.min.mjs?url";
import { settlePromise } from "./settlePromise";
export { createPagePlaceholder } from "./pagePlaceholder";

GlobalWorkerOptions.workerSrc = workerUrl;

type PdfLoadingTask = { destroy: () => Promise<void> };

async function destroyLoadingTask(task: PdfLoadingTask, warning: string): Promise<void> {
  const result = await settlePromise(task.destroy());
  if (!result.ok) console.warn(warning, result.error);
}

export function closePdfPreview(document: PDFDocumentProxy): Promise<void> {
  return destroyLoadingTask(document.loadingTask, "No se pudo cerrar la vista previa:");
}

export async function openPdfPreview(bytes: Uint8Array): Promise<PDFDocumentProxy> {
  const loadingTask = getDocument({ data: bytes.slice() });
  let timeoutId: number | undefined;

  // El límite de tiempo evita que un PDF dañado deje la vista previa esperando para siempre.
  const result = await settlePromise(Promise.race([
    loadingTask.promise,
    new Promise<never>((_, reject) => {
      timeoutId = window.setTimeout(
        () => reject(new Error("El lector PDF tardó demasiado en responder.")),
        15_000,
      );
    }),
  ]));

  if (timeoutId !== undefined) window.clearTimeout(timeoutId);
  if (!result.ok) {
    await destroyLoadingTask(loadingTask, "No se pudo detener la carga de PDF.js:");
    throw result.error;
  }
  return result.value;
}

export async function renderPageThumbnail(
  document: PDFDocumentProxy,
  pageNumber: number,
  extraRotation = 0,
  scale = 0.55,
): Promise<string> {
  const page = await document.getPage(pageNumber);
  const rotation = (page.rotate + extraRotation) % 360;
  const viewport = page.getViewport({ scale, rotation });
  const canvas = window.document.createElement("canvas");

  canvas.width = Math.ceil(viewport.width);
  canvas.height = Math.ceil(viewport.height);

  const result = await settlePromise((async () => {
    await page.render({ canvas, viewport }).promise;
    return canvas.toDataURL("image/jpeg", 0.84);
  })());

  // PDF.js conserva recursos de página y canvas; los libera tanto si el dibujo funciona como si falla.
  page.cleanup();
  canvas.width = 0;
  canvas.height = 0;

  if (!result.ok) throw result.error;
  return result.value;
}
