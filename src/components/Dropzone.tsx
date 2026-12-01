import { useRef, useState, type DragEvent } from "react";
import { settlePromise } from "../lib/settlePromise";
import type { DropzoneProps } from "../types/dropzone";

async function readDroppedItem(item: DataTransferItem): Promise<File | null> {
  return item.kind === "file" ? item.getAsFile() : null;
}

async function getDroppedFiles(dataTransfer: DataTransfer): Promise<File[]> {
  // En una suelta normal, DataTransfer.files es la fuente más fiable.
  const files = Array.from(dataTransfer.files ?? []);
  if (files.length > 0) return files;

  // Algunos navegadores exponen los archivos por items antes de llenar el FileList.
  const items = Array.from(dataTransfer.items ?? []);
  // Si un item falla, conserva los demás archivos válidos de la misma suelta.
  const results = await Promise.all(items.map((item) => settlePromise(readDroppedItem(item))));
  return results.flatMap((result) => result.ok && result.value ? [result.value] : []);
}

export default function Dropzone({ disabled, mode, onFiles }: DropzoneProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [isDragging, setIsDragging] = useState(false);

  function handleDragOver(event: DragEvent<HTMLDivElement>) {
    event.preventDefault();
    event.stopPropagation();
    event.dataTransfer.dropEffect = disabled ? "none" : "copy";
  }

  async function handleDrop(event: DragEvent<HTMLDivElement>) {
    event.preventDefault();
    event.stopPropagation();
    setIsDragging(false);

    if (disabled) return;

    const files = await getDroppedFiles(event.dataTransfer);
    onFiles(files);
  }

  return (
    <div
      className={`dropzone ${isDragging ? "dropzone--active" : ""} ${disabled ? "dropzone--disabled" : ""}`}
      onDragEnter={(event) => {
        event.preventDefault();
        event.stopPropagation();
        if (!disabled) setIsDragging(true);
      }}
      onDragOver={handleDragOver}
      onDragLeave={(event) => {
        event.preventDefault();
        event.stopPropagation();
        if (event.currentTarget === event.target) setIsDragging(false);
      }}
      onDrop={handleDrop}
      aria-label={mode === "merge" ? "Zona para agregar PDF y unirlos" : "Zona para arrastrar varios archivos PDF"}
    >
      <input
        ref={inputRef}
        className="sr-only"
        type="file"
        accept=".pdf,application/pdf"
        multiple
        disabled={disabled}
        onChange={(event) => {
          const input = event.currentTarget;
          const files = Array.from(input.files ?? []);
          input.value = "";
          if (files.length > 0) onFiles(files);
        }}
      />

      <div className="dropzone-icon" aria-hidden="true">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7">
          <path d="M12 16V4m0 0L7.5 8.5M12 4l4.5 4.5" />
          <path d="M4 15.5v3A1.5 1.5 0 0 0 5.5 20h13a1.5 1.5 0 0 0 1.5-1.5v-3" />
        </svg>
      </div>

      <div className="dropzone-copy">
        <p className="dropzone-title">
          {isDragging
            ? "Suelta tus PDF aquí"
            : mode === "merge" ? "Arrastra los PDF en el orden que quieres unir" : "Arrastra varios PDF aquí"}
        </p>
        <p className="dropzone-subtitle">
          {mode === "merge" ? "Puedes cambiar el orden antes de unirlos" : "También puedes seleccionar varios a la vez"}
        </p>
      </div>

      <button
        type="button"
        className="button button--outline"
        disabled={disabled}
        onClick={() => inputRef.current?.click()}
      >
        {mode === "merge" ? "Seleccionar PDF para unir" : "Seleccionar archivos"}
      </button>
    </div>
  );
}
