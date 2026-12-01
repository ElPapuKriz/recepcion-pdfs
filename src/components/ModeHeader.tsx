import type { OperationMode } from "../types/operation-mode";

type ModeHeaderProps = {
  mode: OperationMode;
  disabled: boolean;
  onRequestModeChange: (mode: OperationMode) => void;
};

export default function ModeHeader({ mode, disabled, onRequestModeChange }: ModeHeaderProps) {
  return (
    <header className="app-header">
      <span className="brand-mark" aria-hidden="true">EK</span>
      <div className="app-header-copy">
        <h1>ElKrizKut</h1>
        <p>{mode === "merge" ? "Combina documentos en un solo PDF." : "Separa, gira y descarga tus PDF."}</p>
      </div>
      <div className="mode-switch" role="group" aria-label="Modo de trabajo">
        <button
          type="button"
          className={`mode-switch__button ${mode === "split" ? "is-active" : ""}`}
          onClick={() => onRequestModeChange("split")}
          disabled={disabled}
          aria-pressed={mode === "split"}
        >
          Separar
        </button>
        <button
          type="button"
          className={`mode-switch__button ${mode === "merge" ? "is-active" : ""}`}
          onClick={() => onRequestModeChange("merge")}
          disabled={disabled}
          aria-pressed={mode === "merge"}
        >
          Unir
        </button>
      </div>
    </header>
  );
}
