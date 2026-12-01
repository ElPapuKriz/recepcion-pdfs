import { useCallback, useState } from "react";
import { getErrorMessage } from "../lib/errorMessage";
import { uploadPdfFiles } from "../lib/pdfUpload";
import { settlePromise } from "../lib/settlePromise";
import type { PdfPageItem, SourcePdf } from "../types/pdf";

type PdfUploadOptions = {
  pages: PdfPageItem[];
  onDocumentLoaded: (source: SourcePdf, pages: PdfPageItem[]) => void;
  onThumbnailBatch: (thumbnails: Map<string, string>) => void;
  setNotice: (message: string) => void;
};

export function usePdfUpload({ pages, onDocumentLoaded, onThumbnailBatch, setNotice }: PdfUploadOptions) {
  const [isLoading, setIsLoading] = useState(false);
  const [loadingMessage, setLoadingMessage] = useState("");

  const handleFiles = useCallback(async (files: File[]) => {
    setIsLoading(true);
    setNotice("");
    setLoadingMessage("Preparando archivos PDF…");

    const result = await settlePromise(uploadPdfFiles(files, pages, {
      onStatus: setLoadingMessage,
      onSourceLoaded: onDocumentLoaded,
      onThumbnailBatch,
    }));

    if (result.ok) {
      setNotice(result.value);
    } else {
      const reason = getErrorMessage(result.error, "Error inesperado al procesar los archivos.");
      console.error("Error general al cargar los PDF:", result.error);
      setNotice(`No se pudo completar la carga: ${reason}`);
    }

    // settlePromise siempre termina con un resultado; así se apaga el indicador en ambos casos.
    setIsLoading(false);
    setLoadingMessage("");
  }, [onDocumentLoaded, onThumbnailBatch, pages, setNotice]);

  return { isLoading, loadingMessage, handleFiles };
}
