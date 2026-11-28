import { useEffect, useState } from "react";
import { openPdfPreview, renderPageThumbnail } from "../lib/pdfPreview";
import type { PdfViewerModalProps } from "../types/pdf-viewer-modal";

const MIN_ZOOM = 0.5;
const MAX_ZOOM = 3;
const ZOOM_STEP = 0.25;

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
      let pdfDocument: Awaited<ReturnType<typeof openPdfPreview>> | null = null;

      try {
        pdfDocument = await openPdfPreview(fileBytes);
        const imageUrl = await renderPageThumbnail(
          pdfDocument,
          page.pageNumber,
          (documentRotation + page.rotation) % 360,
          1.65,
        );

        if (!cancelled) setPreviewUrl(imageUrl);
      } catch (previewError) {
        const message = previewError instanceof Error
          ? previewError.message
          : "No se pudo mostrar esta página con PDF.js.";
        if (!cancelled) setError(message);
      } finally {
        if (pdfDocument) {
          try {
            await pdfDocument.loadingTask.destroy();
          } catch (cleanupError) {
            console.warn("No se pudo cerrar la vista previa:", cleanupError);
          }
        }
      }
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
