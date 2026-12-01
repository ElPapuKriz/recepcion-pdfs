import { useCallback, useState } from "react";
import { downloadBlob } from "../lib/downloadBlob";
import { getErrorMessage } from "../lib/errorMessage";
import { createPdfOutput } from "../lib/pdfOutput";
import { settlePromise } from "../lib/settlePromise";
import type { OperationMode } from "../types/operation-mode";
import type { PdfPageItem, SourcePdf } from "../types/pdf";

type SetNotice = (message: string) => void;

export function usePdfExport(setNotice: SetNotice) {
  const [isExporting, setIsExporting] = useState(false);
  const [exportProgress, setExportProgress] = useState(0);

  const downloadOutput = useCallback(async (
    mode: OperationMode,
    sources: SourcePdf[],
    pages: PdfPageItem[],
    selectedCount: number,
  ) => {
    const hasFilesToExport = mode === "merge" ? sources.length > 0 : selectedCount > 0;
    if (!hasFilesToExport || isExporting) return;

    setIsExporting(true);
    setExportProgress(0);
    setNotice("");

    // Agrupa creación y descarga para mostrar ambos tipos de error en el mismo aviso.
    const result = await settlePromise((async () => {
      const output = await createPdfOutput(mode, sources, pages, setExportProgress);
      downloadBlob(output.blob, output.fileName);
    })());

    if (!result.ok) setNotice(getErrorMessage(result.error, "No se pudo crear el archivo."));

    setIsExporting(false);
    setExportProgress(0);
  }, [isExporting, setNotice]);

  return { isExporting, exportProgress, downloadOutput };
}
