import type { PdfPageItem, SourcePdf } from "../types/pdf";

export function getCurrentPeriodCode(date = new Date()): string {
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
  const year = page.periodCode.slice(0, 2);
  const sequence = String(Number(page.sequenceNumber));
  const osCode = source.osCode.trim().toUpperCase();
  return `IE-${page.periodCode}-${sequence} OS-${year}-${osCode}`;
}

export function createIndividualPdfName(page: PdfPageItem): string {
  const year = page.periodCode.slice(0, 2);
  const sequence = String(Number(page.sequenceNumber));
  return `CC_IE-${year}-${sequence}.pdf`;
}

export function validateOsCode(source: SourcePdf): string | null {
  if (source.osCode.trim() && !/^[A-Z0-9]+(?:-[A-Z0-9]+)*$/i.test(source.osCode.trim())) {
    return `El código OS de ${source.name} debe contener solo letras, números o guiones.`;
  }
  return null;
}

