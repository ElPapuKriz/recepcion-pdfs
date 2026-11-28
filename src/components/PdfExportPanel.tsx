import type { PdfExportPanelProps } from "../types/pdf-export-panel";

export default function PdfExportPanel({
  message,
  actionLabel,
  processingLabel,
  isProcessing,
  progress,
  disabled,
  onAction,
}: PdfExportPanelProps) {
  return (
    <div className="export-panel">
      <p>{message}</p>
      <button
        type="button"
        className="button button--primary"
        onClick={onAction}
        disabled={disabled || isProcessing}
      >
        {isProcessing ? `${processingLabel} · ${progress}%` : actionLabel}
      </button>
      {isProcessing && <div className="export-progress" style={{ width: `${progress}%` }} />}
    </div>
  );
}
