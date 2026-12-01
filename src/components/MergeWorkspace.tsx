import MergeFileList from "./MergeFileList";
import PdfExportPanel from "./PdfExportPanel";
import PdfPageCard from "./PdfPageCard";
import WorkspaceActions from "./WorkspaceActions";
import { createOutputPdfName, getCurrentPeriodCode } from "../lib/folderNaming";
import type { PdfPageActions } from "../hooks/usePdfPages";
import type { PdfSourceActions } from "../hooks/usePdfSources";
import type { PdfPageItem, SourcePdf } from "../types/pdf";

type MergeWorkspaceProps = {
  sources: SourcePdf[];
  pagesBySource: Map<string, PdfPageItem[]>;
  totalSourcePageCount: number;
  isLoading: boolean;
  isExporting: boolean;
  exportProgress: number;
  pageActions: Pick<PdfPageActions, "rotatePage" | "openPreview">;
  sourceActions: Pick<PdfSourceActions, "moveSource" | "rotateDocument" | "rotateAllDocuments">;
  onClear: () => void;
  onDownload: () => Promise<void>;
};

export default function MergeWorkspace({
  sources,
  pagesBySource,
  totalSourcePageCount,
  isLoading,
  isExporting,
  exportProgress,
  pageActions,
  sourceActions,
  onClear,
  onDownload,
}: MergeWorkspaceProps) {
  const isDisabled = isLoading || isExporting;

  return (
    <section className="workspace merge-workspace" aria-label="PDF preparados para unir">
      <div className="workspace-summary">
        <p>{sources.length} PDF · {totalSourcePageCount} páginas · se unirán en un archivo</p>
        <WorkspaceActions disabled={isDisabled} onClear={onClear} />
      </div>

      <div className="merge-output-preview">
        <span>Salida</span>
        <strong>{createOutputPdfName(getCurrentPeriodCode(), "1")}</strong>
      </div>

      <MergeFileList sources={sources} disabled={isDisabled} onMove={sourceActions.moveSource} />
      <MergePageGallery
        sources={sources}
        pagesBySource={pagesBySource}
        isDisabled={isDisabled}
        pageActions={pageActions}
        sourceActions={sourceActions}
      />

      <PdfExportPanel
        message={`Se generará un PDF con ${totalSourcePageCount} páginas.`}
        actionLabel="Unir y descargar PDF"
        processingLabel="Uniendo PDF"
        isProcessing={isExporting}
        progress={exportProgress}
        disabled={sources.length === 0 || isLoading}
        onAction={() => void onDownload()}
      />
    </section>
  );
}

type MergePageGalleryProps = {
  sources: MergeWorkspaceProps["sources"];
  pagesBySource: MergeWorkspaceProps["pagesBySource"];
  isDisabled: boolean;
  pageActions: MergeWorkspaceProps["pageActions"];
  sourceActions: Pick<PdfSourceActions, "rotateDocument" | "rotateAllDocuments">;
};

function MergePageGallery({ sources, pagesBySource, isDisabled, pageActions, sourceActions }: MergePageGalleryProps) {
  return (
    <div className="merge-page-galleries">
      <section className="merge-page-gallery" aria-label="Vista previa de todas las páginas para unir">
        <div className="merge-page-galleries__toolbar">
          <p>Vista previa y giros · todas las hojas en una galería</p>
          <button type="button" className="text-button" onClick={sourceActions.rotateAllDocuments} disabled={isDisabled}>
            ↻ Girar todos los PDF 90°
          </button>
        </div>

        <div className="merge-page-gallery__source-list">
          {sources.map((source) => (
            <header className="merge-page-gallery__header" key={source.id}>
              <h3 title={source.name}>{source.name}</h3>
              <div className="merge-page-gallery__actions">
                <span>{source.pageCount} páginas · giro {source.rotation}°</span>
                <button
                  type="button"
                  className="text-button"
                  onClick={() => sourceActions.rotateDocument(source.id)}
                  disabled={isDisabled}
                  aria-label={`Girar todas las páginas de ${source.name} 90 grados`}
                  title={`Girar documento · ${source.rotation}°`}
                >
                  ↻ Girar este PDF
                </button>
              </div>
            </header>
          ))}
        </div>

        <div className="pages-grid merge-pages-grid">
          {sources.flatMap((source) => (pagesBySource.get(source.id) ?? []).map((page) => (
            <PdfPageCard
              mode="merge"
              key={page.id}
              page={page}
              rotation={(source.rotation + page.rotation) % 360}
              isDisabled={isDisabled}
              onPreview={pageActions.openPreview}
              onRotate={pageActions.rotatePage}
            />
          )))}
        </div>
      </section>
    </div>
  );
}
