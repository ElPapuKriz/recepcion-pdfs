import { PDFDocument } from "pdf-lib";
import { createOutputFolderName, createOutputPdfName, validateOsCodeValue } from "./folderNaming";
import { applyPdfRotation } from "./pdfRotation";
import { createZipArchive, generateZipBlob } from "./zipArchive";
import type { PdfPageItem, SourcePdf } from "../types/pdf";

export async function buildMergedPdfZip(
  sources: SourcePdf[],
  pages: PdfPageItem[],
  osCode: string,
  periodCode: string,
  onProgress: (percent: number) => void,
): Promise<Blob> {
  if (sources.length === 0) {
    throw new Error("Agrega al menos un PDF para unir.");
  }

  const osError = validateOsCodeValue(osCode);
  if (osError) throw new Error(osError);

  const mergedDocument = await PDFDocument.create();
  const pageRotationsBySource = new Map<string, Map<number, number>>();
  for (const page of pages) {
    const sourceRotations = pageRotationsBySource.get(page.sourceId) ?? new Map<number, number>();
    sourceRotations.set(page.pageNumber, page.rotation);
    pageRotationsBySource.set(page.sourceId, sourceRotations);
  }

  for (const [index, source] of sources.entries()) {
    try {
      const originalDocument = await PDFDocument.load(source.bytes);
      const copiedPages = await mergedDocument.copyPages(originalDocument, originalDocument.getPageIndices());

      for (const [pageIndex, page] of copiedPages.entries()) {
        const pageRotation = pageRotationsBySource.get(source.id)?.get(pageIndex + 1) ?? 0;
        applyPdfRotation(page, source.rotation, pageRotation);
        mergedDocument.addPage(page);
      }
    } catch (error) {
      const reason = error instanceof Error ? error.message : "El documento no se pudo leer.";
      throw new Error(`No se pudo unir "${source.name}": ${reason}`);
    }

    onProgress(Math.round(((index + 1) / sources.length) * 75));
  }

  const outputBytes = await mergedDocument.save();
  const zip = await createZipArchive();
  const sequenceNumber = "1";
  const folderName = createOutputFolderName(periodCode, sequenceNumber, osCode);
  const fileName = createOutputPdfName(periodCode, sequenceNumber);

  zip.file(`${folderName}/${fileName}`, outputBytes);

  return generateZipBlob(zip, 75, onProgress);
}
