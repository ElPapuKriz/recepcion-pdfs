import { createPagePlaceholder } from "./pagePlaceholder";
import type { PdfPageItem, SourcePdf } from "../types/pdf";

export type LoadedPdfFile = {
  source: SourcePdf;
  pages: PdfPageItem[];
};

export async function readPdfFile(
  file: File,
  periodCode: string,
  firstSequence: number,
): Promise<LoadedPdfFile> {
  const bytes = new Uint8Array(await file.arrayBuffer());
  const { countPdfPages } = await import("./pdfDocument");
  const pageCount = await countPdfPages(bytes);

  if (pageCount === 0) {
    throw new Error("el documento no contiene páginas.");
  }

  const source: SourcePdf = {
    id: crypto.randomUUID(),
    name: file.name,
    bytes,
    pageCount,
    rotation: 0,
    osCode: "",
  };
  const pages = Array.from({ length: pageCount }, (_, index): PdfPageItem => ({
    id: crypto.randomUUID(),
    sourceId: source.id,
    sourceName: file.name,
    pageNumber: index + 1,
    selected: true,
    rotation: 0,
    thumbnailUrl: createPagePlaceholder(index + 1),
    periodCode,
    sequenceNumber: String(firstSequence + index),
  }));

  return { source, pages };
}
