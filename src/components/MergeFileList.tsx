import type { MergeFileListProps } from "../types/merge-file-list";

export default function MergeFileList({ sources, disabled, onRotate, onMove }: MergeFileListProps) {
  return (
    <ol className="merge-file-list" aria-label="Orden de los PDF unidos">
      {sources.map((source, index) => (
        <li className="merge-file-row" key={source.id}>
          <span className="merge-file-order" aria-label={`Posición ${index + 1}`}>{index + 1}</span>
          <div className="merge-file-info">
            <p className="merge-file-name" title={source.name}>{source.name}</p>
            <p className="merge-file-pages">{source.pageCount} páginas · giro {source.rotation}°</p>
          </div>
          <div className="merge-file-actions">
            <button
              type="button"
              className="text-button"
              onClick={() => onRotate(source.id)}
              disabled={disabled}
              aria-label={`Girar ${source.name} 90 grados`}
              title="Girar 90°"
            >
              ↻
            </button>
            <button
              type="button"
              className="text-button"
              onClick={() => onMove(source.id, -1)}
              disabled={disabled || index === 0}
              aria-label={`Mover ${source.name} hacia arriba`}
              title="Mover arriba"
            >
              ↑
            </button>
            <button
              type="button"
              className="text-button"
              onClick={() => onMove(source.id, 1)}
              disabled={disabled || index === sources.length - 1}
              aria-label={`Mover ${source.name} hacia abajo`}
              title="Mover abajo"
            >
              ↓
            </button>
          </div>
        </li>
      ))}
    </ol>
  );
}
