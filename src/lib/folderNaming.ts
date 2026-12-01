import type { PdfPageItem, SourcePdf } from "../types/pdf";

export function getCurrentPeriodCode(date = new Date()): string {
  // El período usa los dos últimos dígitos del año y el mes con dos dígitos.
  const year = String(date.getFullYear()).slice(-2);
  const month = String(date.getMonth() + 1).padStart(2, "0");
  return `${year}${month}`;
}

export function getNextSequence(periodCode: string, pages: PdfPageItem[]): number {
  return pages.reduce((next, page) => {
    if (page.periodCode !== periodCode) return next;
    const sequence = Number(page.sequenceNumber);
    return Number.isSafeInteger(sequence) && sequence >= next ? sequence + 1 : next;
  }, 1);
}

export function createDocumentFolderName(page: PdfPageItem, source: SourcePdf): string {
  return createOutputFolderName(page.periodCode, page.sequenceNumber, source.osCode);
}

export function createIndividualPdfName(page: PdfPageItem): string {
  return createOutputPdfName(page.periodCode, page.sequenceNumber);
}

export function createOutputFolderName(periodCode: string, sequenceNumber: string, osCode: string): string {
  const year = periodCode.slice(0, 2);
  const sequence = String(Number(sequenceNumber));
  return `IE-${periodCode}-${sequence} OS-${year}-${osCode.trim().toUpperCase()}`;
}

export function createOutputPdfName(periodCode: string, sequenceNumber: string): string {
  const sequence = String(Number(sequenceNumber));
  return `CC_IE-${periodCode}-${sequence}.pdf`;
}

export function validateOsCodeValue(osCode: string): string | null {
  const normalizedCode = osCode.trim();
  return normalizedCode && !/^[A-Z0-9()]+(?:-[A-Z0-9()]+)*$/i.test(normalizedCode)
    ? "El código OS debe contener solo letras, números, paréntesis o guiones."
    : null;
}

export function validateOsCode(source: SourcePdf): string | null {
  const error = validateOsCodeValue(source.osCode);
  return error ? `${error} (${source.name})` : null;
}

