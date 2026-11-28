import type { WorkspaceActionsProps } from "../types/workspace-actions";

export default function WorkspaceActions({
  disabled,
  allSelected,
  onToggleAll,
  onRotateAll,
  onClear,
}: WorkspaceActionsProps) {
  return (
    <div className="workspace-actions">
      {onToggleAll && (
        <button type="button" className="text-button" onClick={onToggleAll} disabled={disabled}>
          {allSelected ? "Quitar selección" : "Seleccionar todas"}
        </button>
      )}
      {onRotateAll && (
        <button type="button" className="text-button" onClick={onRotateAll} disabled={disabled}>
          ↻ Girar todos 90°
        </button>
      )}
      <button
        type="button"
        className="text-button text-button--muted"
        onClick={onClear}
        disabled={disabled}
        title="Limpia este lote."
      >
        Limpiar
      </button>
    </div>
  );
}
