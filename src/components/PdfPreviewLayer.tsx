import { lazy, Suspense } from "react";
import type { PdfPageItem, SourcePdf } from "../types/pdf";

const PdfViewerModal = lazy(() => import("./PdfViewerModal"));

type PdfPreviewLayerProps = {
  page: PdfPageItem | null;
  source: SourcePdf | null;
  onClose: () => void;
};

export default function PdfPreviewLayer({ page, source, onClose }: PdfPreviewLayerProps) {
  if (!page || !source) return null;

  return (
    <Suspense fallback={
      <div className="viewer-backdrop">
        <section className="viewer-modal" role="dialog" aria-modal="true" aria-label="Cargando vista previa">
          <div className="viewer-content">
            <p className="viewer-message" role="status">Preparando vista previa…</p>
          </div>
        </section>
      </div>
    }>
      <PdfViewerModal page={page} fileBytes={source.bytes} documentRotation={source.rotation} onClose={onClose} />
    </Suspense>
  );
}
