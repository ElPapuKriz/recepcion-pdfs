import Dropzone from "./Dropzone";
import type { OperationMode } from "../types/operation-mode";

type PdfUploadPanelProps = {
  mode: OperationMode;
  isLoading: boolean;
  isExporting: boolean;
  loadingMessage: string;
  notice: string;
  onFiles: (files: File[]) => void;
  onDismissNotice: () => void;
};

export default function PdfUploadPanel({
  mode,
  isLoading,
  isExporting,
  loadingMessage,
  notice,
  onFiles,
  onDismissNotice,
}: PdfUploadPanelProps) {
  const isMergeMode = mode === "merge";

  return (
    <section className="upload-panel" aria-label={isMergeMode ? "Cargar PDF para unir" : "Cargar documentos PDF"}>
      <p className={`mode-description mode-description--${mode}`}>
        {isMergeMode
          ? "Los documentos se unirán en el orden de la lista. Puedes reordenarlos antes de descargar."
          : "Cada página seleccionada se descargará como un PDF individual dentro de su carpeta."}
      </p>
      <Dropzone mode={mode} disabled={isLoading || isExporting} onFiles={onFiles} />
      {isLoading && (
        <div className="status-message" role="status">
          <span className="loading-spinner" />
          <span>{loadingMessage}</span>
        </div>
      )}
      {notice && (
        <div className="notice-message" role="status">
          <span>{notice}</span>
          <button type="button" onClick={onDismissNotice} aria-label="Cerrar aviso">×</button>
        </div>
      )}
    </section>
  );
}
