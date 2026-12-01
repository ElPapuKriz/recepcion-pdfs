import { PDFDocument } from "pdf-lib";
import { applyPdfRotation } from "./pdfRotation";
import { getErrorMessage } from "./errorMessage";
import { settlePromise } from "./settlePromise";
import type { PdfPageItem, SourcePdf } from "../types/pdf";

export async function buildMergedPdf(
  sources: SourcePdf[],
  pages: PdfPageItem[],
  onProgress: (percent: number) => void,
): Promise<Blob> {
  if (sources.length === 0) {
    throw new Error("Agrega al menos un PDF para unir.");
  }

  const mergedDocument = await PDFDocument.create();
  const pageRotationsBySource = new Map<string, Map<number, number>>();
  // Guarda los giros por PDF y página para aplicarlos durante la copia.
  for (const page of pages) {
    const sourceRotations = pageRotationsBySource.get(page.sourceId) ?? new Map<number, number>();
    sourceRotations.set(page.pageNumber, page.rotation);
    pageRotationsBySource.set(page.sourceId, sourceRotations);
  }

  // Recorre la lista visible para conservar el orden elegido por la persona.
  for (const [index, source] of sources.entries()) {
    const result = await settlePromise(appendSourcePages(mergedDocument, source, pageRotationsBySource));
    if (!result.ok) {
      const reason = getErrorMessage(result.error, "El documento no se pudo leer.");
      throw new Error(`No se pudo unir "${source.name}": ${reason}`);
    }

    onProgress(Math.round(((index + 1) / sources.length) * 85));
  }

  const outputBytes = await mergedDocument.save();
  onProgress(100);
  return new Blob([outputBytes.slice().buffer as ArrayBuffer], { type: "application/pdf" });
}

async function appendSourcePages(
  mergedDocument: PDFDocument,
  source: SourcePdf,
  pageRotationsBySource: Map<string, Map<number, number>>,
): Promise<void> {
  const originalDocument = await PDFDocument.load(source.bytes);
  const copiedPages = await mergedDocument.copyPages(originalDocument, originalDocument.getPageIndices());

  // La interfaz cuenta páginas desde 1, pero los índices de las listas empiezan en 0.
  for (const [pageIndex, page] of copiedPages.entries()) {
    const pageRotation = pageRotationsBySource.get(source.id)?.get(pageIndex + 1) ?? 0;
    applyPdfRotation(page, source.rotation, pageRotation);
    mergedDocument.addPage(page);
  }
}
