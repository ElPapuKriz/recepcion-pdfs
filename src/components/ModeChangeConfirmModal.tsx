import type { ModeChangeConfirmModalProps } from "../types/mode-change-confirm-modal";

export default function ModeChangeConfirmModal({ nextMode, onCancel, onConfirm }: ModeChangeConfirmModalProps) {
  const modeName = nextMode === "merge" ? "Unir" : "Separar";

  return (
    <div className="mode-confirm-backdrop" role="presentation" onMouseDown={(event) => {
      if (event.target === event.currentTarget) onCancel();
    }}>
      <section
        className="mode-confirm-modal"
        role="alertdialog"
        aria-modal="true"
        aria-labelledby="mode-confirm-title"
        aria-describedby="mode-confirm-description"
      >
        <span className="mode-confirm-icon" aria-hidden="true">!</span>
        <h2 id="mode-confirm-title">¿Cambiar al modo {modeName}?</h2>
        <p id="mode-confirm-description">
          Se borrarán los PDF cargados, sus selecciones, giros y códigos OS. Descarga el lote actual antes de continuar si quieres conservarlo.
        </p>
        <div className="mode-confirm-actions">
          <button type="button" className="text-button text-button--muted" onClick={onCancel}>Cancelar</button>
          <button type="button" className="button button--primary" onClick={onConfirm}>Cambiar y limpiar</button>
        </div>
      </section>
    </div>
  );
}
