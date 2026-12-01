import { createOutputPdfName, getCurrentPeriodCode } from "./folderNaming";
import type { OperationMode } from "../types/operation-mode";
import type { PdfPageItem, SourcePdf } from "../types/pdf";

export type PdfOutput = {
  blob: Blob;
  fileName: string;
};

export async function createPdfOutput(
  mode: OperationMode,
  sources: SourcePdf[],
  pages: PdfPageItem[],
  onProgress: (percent: number) => void,
): Promise<PdfOutput> {
  if (mode === "merge") {
    const { buildMergedPdf } = await import("./pdfMergeExport");
    const blob = await buildMergedPdf(sources, pages, onProgress);
    return { blob, fileName: createOutputPdfName(getCurrentPeriodCode(), "1") };
  }

  const { buildPdfZip } = await import("./pdfExport");
  const blob = await buildPdfZip(sources, pages, onProgress);
  return { blob, fileName: "ElKrizKut_PDF_separados.zip" };
}
