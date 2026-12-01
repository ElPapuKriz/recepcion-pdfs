import { getCurrentPeriodCode, getNextSequence } from "./folderNaming";
import { readPdfFile, type LoadedPdfFile } from "./pdfFileLoader";
import { generatePdfThumbnails } from "./pdfThumbnailGenerator";
import { getErrorMessage } from "./errorMessage";
import { settlePromise } from "./settlePromise";
import type { PdfPageItem, SourcePdf } from "../types/pdf";

type PdfUploadCallbacks = {
  onStatus: (message: string) => void;
  onSourceLoaded: (source: SourcePdf, pages: PdfPageItem[]) => void;
  onThumbnailBatch: (thumbnails: Map<string, string>) => void;
};

type FileLoadResult =
  | { ok: true; pageCount: number; warnings: string[] }
  | { ok: false; message: string };

async function loadPdfFile(
  file: File,
  periodCode: string,
  firstSequence: number,
  fileIndex: number,
  totalFiles: number,
  callbacks: PdfUploadCallbacks,
): Promise<FileLoadResult> {
  callbacks.onStatus(`Leyendo PDF ${fileIndex + 1} de ${totalFiles}: ${file.name}`);
  const loadResult = await settlePromise(readPdfFile(file, periodCode, firstSequence));
  if (!loadResult.ok) {
    return { ok: false, message: `${file.name}: ${getErrorMessage(loadResult.error, "No se pudo leer el documento.")}` };
  }

  const { source, pages }: LoadedPdfFile = loadResult.value;
  callbacks.onSourceLoaded(source, pages);
  callbacks.onStatus(`Generando vistas previas · ${file.name}`);
  const thumbnailResult = await settlePromise(generatePdfThumbnails(source, pages, fileIndex, totalFiles, callbacks));
  const warnings = thumbnailResult.ok
    ? thumbnailResult.value
    : [`${source.name}: ${getErrorMessage(thumbnailResult.error, "No se pudieron generar las vistas previas.")}`];
  return { ok: true, pageCount: pages.length, warnings };
}

export async function uploadPdfFiles(
  files: File[],
  existingPages: PdfPageItem[],
  callbacks: PdfUploadCallbacks,
): Promise<string> {
  const pdfFiles = files.filter((file) =>
    file.type === "application/pdf" || file.name.toLowerCase().endsWith(".pdf"),
  );
  const ignoredCount = files.length - pdfFiles.length;

  if (pdfFiles.length === 0) {
    if (files.length === 0) return "No se detectaron archivos. Suelta los PDF dentro del recuadro.";
    return "No se encontraron archivos PDF en la selección.";
  }

  const periodCode = getCurrentPeriodCode();
  let nextSequence = getNextSequence(periodCode, existingPages);
  let processedFiles = 0;
  const warnings: string[] = [];

  // Procesa en el orden elegido para mantener correlativos IE consecutivos entre los PDF válidos.
  for (const [index, file] of pdfFiles.entries()) {
    const fileResult = await settlePromise(
      loadPdfFile(file, periodCode, nextSequence, index, pdfFiles.length, callbacks),
    );
    const result: FileLoadResult = fileResult.ok
      ? fileResult.value
      : { ok: false, message: `${file.name}: ${getErrorMessage(fileResult.error, "No se pudo procesar el documento.")}` };

    if (!result.ok) {
      warnings.push(result.message);
      continue;
    }

    processedFiles += 1;
    nextSequence += result.pageCount;
    warnings.push(...result.warnings);
  }

  const messages = [`${processedFiles} de ${pdfFiles.length} PDF cargados.`];
  if (ignoredCount > 0) messages.push(`${ignoredCount} archivo(s) ignorados porque no eran PDF.`);
  if (warnings.length === 1) messages.push(warnings[0]!);
  if (warnings.length > 1) {
    messages.push(`${warnings.length} aviso(s) durante la carga. Los PDF válidos se conservaron.`);
    console.warn("Avisos al procesar PDF:", warnings);
  }
  return messages.join(" ");
}
