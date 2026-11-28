import { degrees, type PDFPage } from "pdf-lib";

export function applyPdfRotation(page: PDFPage, documentRotation: number, pageRotation = 0): void {
  const originalRotation = page.getRotation().angle;
  page.setRotation(degrees((originalRotation + documentRotation + pageRotation) % 360));
}
