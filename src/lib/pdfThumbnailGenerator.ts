import type { PDFDocumentProxy } from "pdfjs-dist";
import type { PdfPageItem, SourcePdf } from "../types/pdf";
import { getErrorMessage } from "./errorMessage";
import { settlePromise } from "./settlePromise";

const THUMBNAIL_BATCH_SIZE = 8;

type ThumbnailCallbacks = {
  onStatus: (message: string) => void;
  onThumbnailBatch: (thumbnails: Map<string, string>) => void;
};

type PdfPreviewModule = typeof import("./pdfPreview");

export async function generatePdfThumbnails(
  source: SourcePdf,
  pages: PdfPageItem[],
  fileIndex: number,
  totalFiles: number,
  callbacks: ThumbnailCallbacks,
): Promise<string[]> {
  // Carga PDF.js solo al crear miniaturas y mantiene pequeño el paquete inicial de la página.
  const moduleResult = await settlePromise(import("./pdfPreview"));
  if (!moduleResult.ok) return [getPreviewFallbackMessage(source, moduleResult.error)];

  const previewTools: PdfPreviewModule = moduleResult.value;
  const documentResult = await settlePromise(previewTools.openPdfPreview(source.bytes));
  if (!documentResult.ok) return [getPreviewFallbackMessage(source, documentResult.error)];

  const previewDocument: PDFDocumentProxy = documentResult.value;
  const warnings: string[] = [];
  const pendingThumbnails = new Map<string, string>();

  function publishThumbnails() {
    if (pendingThumbnails.size === 0) return;
    // Publica grupos pequeños para mostrar miniaturas mientras se procesan las páginas siguientes.
    callbacks.onThumbnailBatch(new Map(pendingThumbnails));
    pendingThumbnails.clear();
  }

  const thumbnailWork = await settlePromise((async () => {
    for (const page of pages) {
      callbacks.onStatus(`PDF ${fileIndex + 1}/${totalFiles} · ${source.name} · Página ${page.pageNumber}/${pages.length}`);
      const result = await settlePromise(previewTools.renderPageThumbnail(previewDocument, page.pageNumber));

      if (!result.ok) {
        warnings.push(`${source.name}, página ${page.pageNumber}: ${getErrorMessage(result.error, "No se pudo generar la miniatura.")}`);
        continue;
      }

      pendingThumbnails.set(page.id, result.value);
      if (pendingThumbnails.size >= THUMBNAIL_BATCH_SIZE) publishThumbnails();
    }

    publishThumbnails();
    return warnings;
  })());

  // Cierra el PDF para liberar recursos aunque falle una función que informa el progreso.
  const closeResult = await settlePromise(previewTools.closePdfPreview(previewDocument));
  if (!thumbnailWork.ok) return [getPreviewFallbackMessage(source, thumbnailWork.error)];
  if (!closeResult.ok) console.warn("No se pudo cerrar la vista previa:", closeResult.error);
  return thumbnailWork.value;
}

function getPreviewFallbackMessage(source: SourcePdf, error: unknown): string {
  const reason = getErrorMessage(error, "No se pudo iniciar PDF.js.");
  return `${source.name}: se cargaron sus páginas; se usarán las vistas previas de respaldo (${reason}).`;
}
