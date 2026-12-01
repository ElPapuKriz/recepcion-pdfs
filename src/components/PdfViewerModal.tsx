import { useEffect, useState } from "react";
import type { PDFDocumentProxy } from "pdfjs-dist";
import { closePdfPreview, openPdfPreview, renderPageThumbnail } from "../lib/pdfPreview";
import { getErrorMessage } from "../lib/errorMessage";
import { settlePromise } from "../lib/settlePromise";
import type { PdfViewerModalProps } from "../types/pdf-viewer-modal";

const MIN_ZOOM = 0.5;
const MAX_ZOOM = 3;
const ZOOM_STEP = 0.25;

type PreviewImageResult = { imageUrl: string } | { error: unknown };

async function createPreviewImage(
  fileBytes: Uint8Array,
  pageNumber: number,
  rotation: number,
): Promise<PreviewImageResult> {
  // Abre PDF.js, dibuja la página solicitada y cierra el documento para liberar el worker.
  const openResult = await settlePromise(openPdfPreview(fileBytes));
  if (!openResult.ok) return { error: openResult.error };

  const previewDocument: PDFDocumentProxy = openResult.value;
  const imageResult = await settlePromise(
    renderPageThumbnail(previewDocument, pageNumber, rotation, 1.65),
  );
  const closeResult = await settlePromise(closePdfPreview(previewDocument));

  // Cierra el documento aunque falle el dibujo, porque mantiene activo un worker de PDF.js.
  if (!closeResult.ok) console.warn("No se pudo cerrar la vista previa:", closeResult.error);
  return imageResult.ok ? { imageUrl: imageResult.value } : { error: imageResult.error };
}

export default function PdfViewerModal({
  page,
  fileBytes,
  documentRotation,
  onClose,
}: PdfViewerModalProps) {
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [fallbackUrl, setFallbackUrl] = useState<string | null>(null);
  const [error, setError] = useState("");
  const [zoom, setZoom] = useState(1);

  useEffect(() => {
    setZoom(1);
  }, [page.id]);

  useEffect(() => {
    function handleEscape(event: KeyboardEvent) {
      if (event.key === "Escape") onClose();
    }

    window.addEventListener("keydown", handleEscape);
    return () => window.removeEventListener("keydown", handleEscape);
  }, [onClose]);

  useEffect(() => {
    let cancelled = false;
    const pdfBlob = new Blob([fileBytes.slice().buffer], { type: "application/pdf" });
    const browserPdfUrl = URL.createObjectURL(pdfBlob);

    setPreviewUrl(null);
    setFallbackUrl(`${browserPdfUrl}#page=${page.pageNumber}&view=FitH`);
    setError("");

    async function loadPreview() {
      const result = await createPreviewImage(
        fileBytes,
        page.pageNumber,
        (documentRotation + page.rotation) % 360,
      );

      if (cancelled) return;
      if ("imageUrl" in result) {
        setPreviewUrl(result.imageUrl);
        return;
      }

      setError(getErrorMessage(result.error, "No se pudo mostrar esta página con PDF.js."));
    }

    void loadPreview();
    return () => {
      cancelled = true;
      URL.revokeObjectURL(browserPdfUrl);
    };
  }, [fileBytes, page.pageNumber, page.rotation, documentRotation]);

  return (
    <div
      className="viewer-backdrop"
      role="presentation"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <section
        className="viewer-modal"
        role="dialog"
        aria-modal="true"
        aria-label={`Vista previa: ${page.sourceName}, página ${page.pageNumber}`}
        onKeyDown={(event) => {
          if (event.key === "Escape") onClose();
        }}
        tabIndex={-1}
      >
        <header className="viewer-header">
          <div className="viewer-zoom-controls" aria-label="Controles de zoom">
            <button
              type="button"
              className="viewer-zoom-button"
              onClick={() => setZoom((current) => Math.max(MIN_ZOOM, current - ZOOM_STEP))}
              disabled={zoom <= MIN_ZOOM}
              aria-label="Alejar vista"
              title="Alejar"
            >
              −
            </button>
            <button
              type="button"
              className="viewer-zoom-level"
              onClick={() => setZoom(1)}
              disabled={zoom === 1}
              aria-label={`Restablecer zoom: ${Math.round(zoom * 100)} por ciento`}
              title="Restablecer zoom"
            >
              {Math.round(zoom * 100)}%
            </button>
            <button
              type="button"
              className="viewer-zoom-button"
              onClick={() => setZoom((current) => Math.min(MAX_ZOOM, current + ZOOM_STEP))}
              disabled={zoom >= MAX_ZOOM}
              aria-label="Ampliar vista"
              title="Ampliar"
            >
              +
            </button>
          </div>
          <div className="viewer-heading">
            <p className="viewer-title">{page.sourceName}</p>
            <p className="viewer-subtitle">Página {page.pageNumber}</p>
          </div>
          <button type="button" className="viewer-close" onClick={onClose} aria-label="Cerrar vista previa">
            ×
          </button>
        </header>

        <div className="viewer-content">
          {previewUrl ? (
            <div className="viewer-image-stage" style={{ width: `${zoom * 100}%` }}>
              <img
                className={`viewer-image ${zoom > 1 ? "viewer-image--zoomed" : ""}`}
                src={previewUrl}
                alt={`Vista ampliada de la página ${page.pageNumber}`}
              />
            </div>
          ) : fallbackUrl ? (
            <div className="viewer-fallback">
              <p className="viewer-message">
                {error ? "Vista previa alternativa del navegador." : "Abriendo documento…"}
              </p>
              <iframe
                className="viewer-fallback-frame"
                src={fallbackUrl}
                title={`PDF ${page.sourceName}, página ${page.pageNumber}`}
                style={{
                  width: `${100 / zoom}%`,
                  height: `${100 / zoom}%`,
                  flex: "none",
                  transform: `scale(${zoom})`,
                  transformOrigin: "top left",
                }}
              />
            </div>
          ) : (
            <p className="viewer-message">Preparando vista previa…</p>
          )}
        </div>
      </section>
    </div>
  );
}
