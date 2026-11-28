import { degrees, PDFDocument } from "pdf-lib";
import { createDocumentFolderName, createIndividualPdfName, validateOsCode } from "./folderNaming";
import type { PdfPageItem, SourcePdf } from "../types/pdf";

export async function buildPdfZip(
  sources: SourcePdf[],
  pages: PdfPageItem[],
  onProgress: (percent: number) => void,
): Promise<Blob> {
  const selectedPages = pages.filter((page) => page.selected);
  if (selectedPages.length === 0) {
    throw new Error("Selecciona al menos una página para crear el ZIP.");
  }

  const sourceById = new Map(sources.map((source) => [source.id, source]));
  const loadedDocuments = new Map<string, PDFDocument>();
  const { default: JSZip } = await import("jszip");
  const zip = new JSZip();
  const folderByPage = new Map<string, string>();
  const usedFolders = new Set<string>();
  const usedIeNumbers = new Map<string, Set<string>>();
  const validatedSources = new Set<string>();

  for (const page of selectedPages) {
    const source = sourceById.get(page.sourceId);
    if (!source) {
      throw new Error(`No se encontró el PDF original: ${page.sourceName}`);
    }

    if (!validatedSources.has(source.id)) {
      const osError = validateOsCode(source);
      if (osError) throw new Error(osError);
      validatedSources.add(source.id);
    }

    const sequence = Number(page.sequenceNumber);
    if (!Number.isSafeInteger(sequence) || sequence < 1) {
      throw new Error(`El número IE automático de la página ${page.pageNumber} no es válido.`);
    }

    const periodNumbers = usedIeNumbers.get(page.periodCode) ?? new Set<string>();
    if (periodNumbers.has(String(sequence))) {
      throw new Error(`El número IE ${sequence} está repetido para el período ${page.periodCode}.`);
    }
    periodNumbers.add(String(sequence));
    usedIeNumbers.set(page.periodCode, periodNumbers);

    const folderName = createDocumentFolderName(page, source);
    if (usedFolders.has(folderName.toLowerCase())) {
      throw new Error(`Hay más de una página con el nombre de carpeta "${folderName}".`);
    }

    usedFolders.add(folderName.toLowerCase());
    folderByPage.set(page.id, folderName);
  }

  try {
    for (const [index, page] of selectedPages.entries()) {
      const source = sourceById.get(page.sourceId)!;

      let originalDocument = loadedDocuments.get(source.id);

      if (!originalDocument) {
        originalDocument = await PDFDocument.load(source.bytes);
        loadedDocuments.set(source.id, originalDocument);
      }

      const outputDocument = await PDFDocument.create();
      const [copiedPage] = await outputDocument.copyPages(originalDocument, [page.pageNumber - 1]);
      outputDocument.addPage(copiedPage);
      const originalRotation = copiedPage.getRotation().angle;
      copiedPage.setRotation(degrees((originalRotation + source.rotation + page.rotation) % 360));

      const outputBytes = await outputDocument.save();
      const folderName = folderByPage.get(page.id)!;
      const outputName = createIndividualPdfName(page);

      zip.file(`${folderName}/${outputName}`, outputBytes);
      onProgress(Math.round(((index + 1) / selectedPages.length) * 85));
    }

    const zipBlob = await zip.generateAsync(
      {
        type: "blob",
        compression: "DEFLATE",
        compressionOptions: { level: 6 },
      },
      (metadata) => onProgress(85 + Math.round(metadata.percent * 0.15)),
    );

    return zipBlob;
  } finally {
    loadedDocuments.clear();
  }
}
