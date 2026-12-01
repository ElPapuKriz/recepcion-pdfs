import { useCallback, useState } from "react";
import MergeWorkspace from "../components/MergeWorkspace";
import ModeChangeConfirmModal from "../components/ModeChangeConfirmModal";
import ModeHeader from "../components/ModeHeader";
import PdfPreviewLayer from "../components/PdfPreviewLayer";
import PdfUploadPanel from "../components/PdfUploadPanel";
import SplitWorkspace from "../components/SplitWorkspace";
import { usePdfExport } from "../hooks/usePdfExport";
import { usePdfPages } from "../hooks/usePdfPages";
import { usePdfSources } from "../hooks/usePdfSources";
import { usePdfUpload } from "../hooks/usePdfUpload";
import { useWorkspaceMode } from "../hooks/useWorkspaceMode";
import type { PdfPageItem, SourcePdf } from "../types/pdf";

export default function HomePage() {
  // Esta página conecta la interfaz; cada hook mantiene aparte su estado y su comportamiento.
  const [notice, setNotice] = useState("");
  const pageState = usePdfPages();
  const sourceState = usePdfSources(setNotice);
  const exporter = usePdfExport(setNotice);

  const addLoadedDocument = useCallback((source: SourcePdf, pages: PdfPageItem[]) => {
    sourceState.actions.addSource(source);
    pageState.actions.addPages(pages);
  }, [pageState.actions.addPages, sourceState.actions.addSource]);

  const upload = usePdfUpload({
    pages: pageState.pages,
    onDocumentLoaded: addLoadedDocument,
    onThumbnailBatch: pageState.actions.applyThumbnailBatch,
    setNotice,
  });

  const clearNotice = useCallback(() => setNotice(""), []);
  const clearWorkspace = useCallback(() => {
    pageState.actions.clearPages();
    sourceState.actions.clearSources();
    clearNotice();
  }, [clearNotice, pageState.actions.clearPages, sourceState.actions.clearSources]);

  const hasWorkspace = sourceState.sources.length > 0 || pageState.pages.length > 0;
  const isBusy = upload.isLoading || exporter.isExporting;
  const mode = useWorkspaceMode({ hasWorkspace, isBusy, clearWorkspace, clearNotice });
  const previewSource = pageState.previewPage
    ? sourceState.sources.find((source) => source.id === pageState.previewPage?.sourceId) ?? null
    : null;

  const downloadOutput = () => exporter.downloadOutput(
    mode.mode,
    sourceState.sources,
    pageState.pages,
    pageState.selectedCount,
  );

  return (
    <main className={`app-shell app-shell--${mode.mode}`}>
      <ModeHeader mode={mode.mode} disabled={isBusy} onRequestModeChange={mode.actions.requestModeChange} />

      <PdfUploadPanel
        mode={mode.mode}
        isLoading={upload.isLoading}
        isExporting={exporter.isExporting}
        loadingMessage={upload.loadingMessage}
        notice={notice}
        onFiles={upload.handleFiles}
        onDismissNotice={clearNotice}
      />

      {mode.mode === "split" && sourceState.sources.length > 0 && (
        <SplitWorkspace
          sources={sourceState.sources}
          pagesBySource={pageState.pagesBySource}
          totalPageCount={pageState.totalPageCount}
          selectedCount={pageState.selectedCount}
          allSelected={pageState.allSelected}
          isLoading={upload.isLoading}
          isExporting={exporter.isExporting}
          exportProgress={exporter.exportProgress}
          editingOsSourceId={sourceState.editingOsSourceId}
          osDraft={sourceState.osDraft}
          pageActions={pageState.actions}
          sourceActions={sourceState.actions}
          onClear={clearWorkspace}
          onDownload={downloadOutput}
        />
      )}
      {mode.mode === "merge" && sourceState.sources.length > 0 && (
        <MergeWorkspace
          sources={sourceState.sources}
          pagesBySource={pageState.pagesBySource}
          totalSourcePageCount={sourceState.totalSourcePageCount}
          isLoading={upload.isLoading}
          isExporting={exporter.isExporting}
          exportProgress={exporter.exportProgress}
          pageActions={pageState.actions}
          sourceActions={sourceState.actions}
          onClear={clearWorkspace}
          onDownload={downloadOutput}
        />
      )}

      <footer className="app-footer">
        Programa creado por Christopher para poder agilizar los tiempos de recepcion 😜😜
      </footer>

      <PdfPreviewLayer page={pageState.previewPage} source={previewSource} onClose={pageState.actions.closePreview} />

      {mode.pendingMode && (
        <ModeChangeConfirmModal
          nextMode={mode.pendingMode}
          onCancel={mode.actions.cancelModeChange}
          onConfirm={mode.actions.confirmModeChange}
        />
      )}
    </main>
  );
}
