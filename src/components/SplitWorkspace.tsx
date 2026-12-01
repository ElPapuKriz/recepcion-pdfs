import PdfExportPanel from "./PdfExportPanel";
import PdfPageCard from "./PdfPageCard";
import WorkspaceActions from "./WorkspaceActions";
import { createDocumentFolderName, createIndividualPdfName, getCurrentPeriodCode } from "../lib/folderNaming";
import type { PdfPageActions } from "../hooks/usePdfPages";
import type { PdfSourceActions } from "../hooks/usePdfSources";
import type { PdfPageItem, SourcePdf } from "../types/pdf";

type SplitWorkspaceProps = {
  sources: SourcePdf[];
  pagesBySource: Map<string, PdfPageItem[]>;
  totalPageCount: number;
  selectedCount: number;
  allSelected: boolean;
  isLoading: boolean;
  isExporting: boolean;
  exportProgress: number;
  editingOsSourceId: string | null;
  osDraft: string;
  pageActions: Pick<PdfPageActions, "togglePage" | "toggleAllPages" | "rotatePage" | "openPreview">;
  sourceActions: Pick<PdfSourceActions, "rotateDocument" | "rotateAllDocuments" | "startEditingOs" | "updateOsDraft" | "saveOsCode" | "cancelOsEdit">;
  onClear: () => void;
  onDownload: () => Promise<void>;
};

export default function SplitWorkspace({
  sources,
  pagesBySource,
  totalPageCount,
  selectedCount,
  allSelected,
  isLoading,
  isExporting,
  exportProgress,
  editingOsSourceId,
  osDraft,
  pageActions,
  sourceActions,
  onClear,
  onDownload,
}: SplitWorkspaceProps) {
  const isDisabled = isLoading || isExporting;

  return (
    <section className="workspace" aria-label="Páginas cargadas">
      <div className="workspace-summary">
        <p>{sources.length} PDF cargados · {totalPageCount} PDF individuales · {selectedCount} seleccionados</p>
        <WorkspaceActions
          disabled={isDisabled}
          allSelected={allSelected}
          onToggleAll={pageActions.toggleAllPages}
          onRotateAll={sourceActions.rotateAllDocuments}
          onClear={onClear}
        />
      </div>

      <div className="document-list">
        {sources.map((source) => (
          <SplitDocument
            key={source.id}
            source={source}
            pages={pagesBySource.get(source.id) ?? []}
            isDisabled={isDisabled}
            editingOsSourceId={editingOsSourceId}
            osDraft={osDraft}
            pageActions={pageActions}
            sourceActions={sourceActions}
          />
        ))}
      </div>

      <PdfExportPanel
        message={selectedCount === 0 ? "Selecciona al menos una página" : `${selectedCount} páginas listas para descargar`}
        actionLabel="Descargar ZIP"
        processingLabel="Creando ZIP"
        isProcessing={isExporting}
        progress={exportProgress}
        disabled={selectedCount === 0 || isLoading}
        onAction={() => void onDownload()}
      />
    </section>
  );
}

type SplitDocumentProps = {
  source: SourcePdf;
  pages: PdfPageItem[];
  isDisabled: boolean;
  editingOsSourceId: string | null;
  osDraft: string;
  pageActions: Pick<PdfPageActions, "togglePage" | "rotatePage" | "openPreview">;
  sourceActions: Pick<PdfSourceActions, "rotateDocument" | "startEditingOs" | "updateOsDraft" | "saveOsCode" | "cancelOsEdit">;
};

function SplitDocument({ source, pages, isDisabled, editingOsSourceId, osDraft, pageActions, sourceActions }: SplitDocumentProps) {
  const osYear = pages[0]?.periodCode.slice(0, 2) ?? getCurrentPeriodCode().slice(0, 2);

  return (
    <section className="document-group" aria-label={`Páginas de ${source.name}`}>
      <header className="document-group__header">
        <h2 title={source.name}>{source.name}</h2>
        <p>{pages.length} páginas · cada una se exporta por separado</p>
        <div className="document-group__actions">
          <button type="button" className="text-button" onClick={() => sourceActions.rotateDocument(source.id)} disabled={isDisabled}>
            <span aria-hidden="true">↻</span>
            {`Girar todas 90° · ${source.rotation}°`}
          </button>
          <button type="button" className="text-button" onClick={() => sourceActions.startEditingOs(source)} disabled={isDisabled}>
            {source.osCode ? "Editar OS" : "Agregar OS"}
          </button>
        </div>
        <p className="document-group__hint">OS-{osYear}-{source.osCode}</p>
      </header>

      {editingOsSourceId === source.id && (
        <div className="os-editor">
          <label className="folder-metadata__field">
            <span>Código OS (opcional; se aplica a todas las páginas)</span>
            <input
              type="text"
              value={osDraft}
              maxLength={32}
              placeholder="Ej. 11011D"
              onChange={(event) => sourceActions.updateOsDraft(event.currentTarget.value.toUpperCase())}
              aria-label={`Código OS para todas las páginas de ${source.name}`}
            />
          </label>
          <div className="os-editor__actions">
            <button type="button" className="text-button" onClick={() => sourceActions.saveOsCode(source)}>Guardar OS</button>
            <button type="button" className="text-button text-button--muted" onClick={sourceActions.cancelOsEdit}>Cancelar</button>
          </div>
        </div>
      )}

      <div className="pages-grid">
        {pages.map((page) => (
          <PdfPageCard
            mode="split"
            key={page.id}
            page={page}
            rotation={(source.rotation + page.rotation) % 360}
            folderName={createDocumentFolderName(page, source)}
            outputFileName={createIndividualPdfName(page)}
            isDisabled={isDisabled}
            onPreview={pageActions.openPreview}
            onToggle={pageActions.togglePage}
            onRotate={pageActions.rotatePage}
          />
        ))}
      </div>
    </section>
  );
}
