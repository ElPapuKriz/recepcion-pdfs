import { lazy, Suspense, useCallback, useMemo, useState } from "react";
import Dropzone from "../components/Dropzone";
import MergeFileList from "../components/MergeFileList";
import ModeChangeConfirmModal from "../components/ModeChangeConfirmModal";
import PdfExportPanel from "../components/PdfExportPanel";
import PdfPageCard from "../components/PdfPageCard";
import WorkspaceActions from "../components/WorkspaceActions";
import { createDocumentFolderName, createIndividualPdfName, createOutputFolderName, createOutputPdfName, getCurrentPeriodCode, getNextSequence, validateOsCode, validateOsCodeValue } from "../lib/folderNaming";
import type { OperationMode } from "../types/operation-mode";
import type { PdfPageItem, SourcePdf } from "../types/pdf";
import type { PDFDocumentProxy } from "pdfjs-dist";

const THUMBNAIL_UPDATE_BATCH_SIZE = 8;
const PdfViewerModal = lazy(() => import("../components/PdfViewerModal"));

export default function HomePage() {
  const [operationMode, setOperationMode] = useState<OperationMode>("split");
  const [pendingMode, setPendingMode] = useState<OperationMode | null>(null);
  const [sources, setSources] = useState<SourcePdf[]>([]);
  const [pages, setPages] = useState<PdfPageItem[]>([]);
  const [mergeOsCode, setMergeOsCode] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [loadingMessage, setLoadingMessage] = useState("");
  const [isExporting, setIsExporting] = useState(false);
  const [exportProgress, setExportProgress] = useState(0);
  const [notice, setNotice] = useState("");
  const [previewPageId, setPreviewPageId] = useState<string | null>(null);
  const [editingOsSourceId, setEditingOsSourceId] = useState<string | null>(null);
  const [osDraft, setOsDraft] = useState("");

  const { pagesBySource, selectedCount } = useMemo(() => {
    const groupedPages = new Map<string, { pages: PdfPageItem[]; selectedCount: number }>();
    let selectedCount = 0;

    for (const page of pages) {
      let group = groupedPages.get(page.sourceId);
      if (!group) {
        group = { pages: [], selectedCount: 0 };
        groupedPages.set(page.sourceId, group);
      }

      group.pages.push(page);
      if (page.selected) {
        group.selectedCount += 1;
        selectedCount += 1;
      }
    }

    return { pagesBySource: groupedPages, selectedCount };
  }, [pages]);
  const totalSourcePageCount = useMemo(
    () => sources.reduce((total, source) => total + source.pageCount, 0),
    [sources],
  );
  const allSelected = pages.length > 0 && selectedCount === pages.length;
  const previewPage = pages.find((page) => page.id === previewPageId) ?? null;
  const previewSource = previewPage
    ? sources.find((source) => source.id === previewPage.sourceId) ?? null
    : null;

  async function handleFiles(incomingFiles: File[]) {
    const allFiles = Array.from(incomingFiles);
    const pdfFiles = allFiles.filter(
      (file) => file.type === "application/pdf" || file.name.toLowerCase().endsWith(".pdf"),
    );
    const ignoredCount = allFiles.length - pdfFiles.length;

    if (pdfFiles.length === 0) {
      setNotice(allFiles.length === 0
        ? "No se detectaron archivos. Suelta los PDF dentro del recuadro."
        : "No se encontraron archivos PDF en la selección.");
      return;
    }

    setIsLoading(true);
    setNotice("");
    setLoadingMessage(`Se recibieron ${pdfFiles.length} PDF. Preparando…`);

    const errors: string[] = [];
    let processedFiles = 0;
    const periodCode = getCurrentPeriodCode();
    let nextSequence = getNextSequence(periodCode, pages);

    try {
      const [{ countPdfPages }, previewTools] = await Promise.all([
        import("../lib/pdfDocument"),
        import("../lib/pdfPreview"),
      ]);

      for (const [fileIndex, file] of pdfFiles.entries()) {
        let previewDocument: PDFDocumentProxy | null = null;
        let source: SourcePdf | null = null;

        try {
          setLoadingMessage(`Leyendo PDF ${fileIndex + 1} de ${pdfFiles.length}: ${file.name}`);
          const bytes = new Uint8Array(await file.arrayBuffer());

          // Count pages with pdf-lib. Preview rendering is optional and must not block the upload.
          const pageCount = await countPdfPages(bytes);
          if (pageCount === 0) {
            errors.push(`${file.name}: el documento no contiene páginas.`);
            continue;
          }

          source = {
            id: crypto.randomUUID(),
            name: file.name,
            bytes,
            pageCount,
            rotation: 0,
            osCode: "",
          };

          setSources((current) => [...current, source!]);
          processedFiles += 1;

          if (previewTools) {
            const initialPages: PdfPageItem[] = Array.from({ length: pageCount }, (_, index) => ({
              id: crypto.randomUUID(),
              sourceId: source!.id,
              sourceName: file.name,
              pageNumber: index + 1,
              selected: true,
              rotation: 0,
              thumbnailUrl: previewTools.createPagePlaceholder(index + 1),
              periodCode,
              sequenceNumber: String(nextSequence++),
            }));
            setPages((current) => [...current, ...initialPages]);

            // Show all pages before starting the optional thumbnail renderer.
            setLoadingMessage(`Generando vistas previas · ${file.name}`);
            try {
              previewDocument = await previewTools.openPdfPreview(bytes);
            } catch (previewError) {
              const reason = previewError instanceof Error
                ? previewError.message
                : "No se pudo iniciar PDF.js.";
              errors.push(`${file.name}: se cargaron sus páginas; se usará el visor del navegador (${reason}).`);
            }

            if (previewDocument) {
              const pendingThumbnails = new Map<string, string>();

              function flushThumbnailUpdates() {
                if (pendingThumbnails.size === 0) return;

                const thumbnails = new Map(pendingThumbnails);
                pendingThumbnails.clear();
                setPages((current) => current.map((item) => {
                  const thumbnailUrl = thumbnails.get(item.id);
                  return thumbnailUrl ? { ...item, thumbnailUrl } : item;
                }));
              }

              for (const page of initialPages) {
                setLoadingMessage(
                  `PDF ${fileIndex + 1}/${pdfFiles.length} · ${file.name} · Página ${page.pageNumber}/${pageCount}`,
                );

                try {
                  const thumbnailUrl = await previewTools.renderPageThumbnail(previewDocument, page.pageNumber);
                  pendingThumbnails.set(page.id, thumbnailUrl);
                  if (pendingThumbnails.size >= THUMBNAIL_UPDATE_BATCH_SIZE) {
                    flushThumbnailUpdates();
                  }
                } catch (pageError) {
                  const reason = pageError instanceof Error
                    ? pageError.message
                    : "No se pudo generar la miniatura.";
                  errors.push(`${file.name}, página ${page.pageNumber}: ${reason}`);
                }
              }

              flushThumbnailUpdates();
            }
          }
        } catch (error) {
          const reason = error instanceof Error
            ? error.message
            : "No se pudo leer el documento.";
          errors.push(`${file.name}: ${reason}`);
          console.error(`Error al procesar ${file.name}:`, error);

          if (source) {
            setSources((current) => current.filter((item) => item.id !== source?.id));
            setPages((current) => current.filter((page) => page.sourceId !== source?.id));
          }
        } finally {
          if (previewDocument) {
            try {
              await previewDocument.loadingTask.destroy();
            } catch (cleanupError) {
              console.warn("No se pudo cerrar el lector PDF:", cleanupError);
            }
          }
        }
      }

      const messages: string[] = [`${processedFiles} de ${pdfFiles.length} PDF cargados.`];
      if (ignoredCount > 0) messages.push(`${ignoredCount} archivo(s) ignorados porque no eran PDF.`);
      if (errors.length > 0) {
        messages.push(errors.length === 1
          ? errors[0]!
          : `${errors.length} aviso(s) durante la carga. Los PDF válidos se conservaron.`);
        console.warn("Avisos al procesar PDF:", errors);
      }
      setNotice(messages.join(" "));
    } catch (error) {
      const reason = error instanceof Error ? error.message : "Error inesperado al procesar los archivos.";
      console.error("Error general al procesar los archivos:", error);
      setNotice(`No se pudo completar la carga: ${reason}`);
    } finally {
      setIsLoading(false);
      setLoadingMessage("");
    }
  }

  const togglePage = useCallback((pageId: string) => {
    setPages((current) => current.map((page) =>
      page.id === pageId ? { ...page, selected: !page.selected } : page,
    ));
  }, []);

  function toggleAllPages() {
    const shouldSelect = !allSelected;
    setPages((current) => current.map((page) => ({ ...page, selected: shouldSelect })));
  }

  const rotatePage = useCallback((pageId: string) => {
    setPages((current) => current.map((page) => page.id === pageId
      ? { ...page, rotation: (page.rotation + 90) % 360 }
      : page,
    ));
  }, []);

  const openPreview = useCallback((pageId: string) => {
    setPreviewPageId(pageId);
  }, []);

  function rotateDocument(sourceId: string) {
    setSources((current) => current.map((source) => source.id === sourceId
      ? { ...source, rotation: (source.rotation + 90) % 360 }
      : source,
    ));
  }

  function rotateAllDocuments() {
    setSources((current) => current.map((source) => ({
      ...source,
      rotation: (source.rotation + 90) % 360,
    })));
  }

  function moveSource(sourceId: string, direction: -1 | 1) {
    setSources((current) => {
      const currentIndex = current.findIndex((source) => source.id === sourceId);
      const targetIndex = currentIndex + direction;
      if (currentIndex < 0 || targetIndex < 0 || targetIndex >= current.length) return current;

      const reordered = [...current];
      [reordered[currentIndex], reordered[targetIndex]] = [reordered[targetIndex]!, reordered[currentIndex]!];
      return reordered;
    });
  }

  function startEditingOs(source: SourcePdf) {
    setEditingOsSourceId(source.id);
    setOsDraft(source.osCode);
  }

  function saveOsCode(source: SourcePdf) {
    const updatedSource = { ...source, osCode: osDraft.trim().toUpperCase() };
    const error = validateOsCode(updatedSource);
    if (error) {
      setNotice(error);
      return;
    }

    setSources((current) => current.map((item) => item.id === source.id ? updatedSource : item));
    setEditingOsSourceId(null);
    setOsDraft("");
  }

  async function downloadZip() {
    const hasExportableFiles = operationMode === "merge" ? sources.length > 0 : selectedCount > 0;
    if (!hasExportableFiles || isExporting) return;

    if (operationMode === "merge") {
      const osError = validateOsCodeValue(mergeOsCode);
      if (osError) {
        setNotice(osError);
        return;
      }
    }

    setIsExporting(true);
    setExportProgress(0);
    setNotice("");

    try {
      let zipBlob: Blob;
      if (operationMode === "merge") {
        const { buildMergedPdfZip } = await import("../lib/pdfMergeExport");
        zipBlob = await buildMergedPdfZip(sources, pages, mergeOsCode, getCurrentPeriodCode(), setExportProgress);
      } else {
        const { buildPdfZip } = await import("../lib/pdfExport");
        zipBlob = await buildPdfZip(sources, pages, setExportProgress);
      }

      const downloadUrl = URL.createObjectURL(zipBlob);
      const anchor = window.document.createElement("a");
      anchor.href = downloadUrl;
      anchor.download = operationMode === "merge"
        ? "ElKrizKut_PDF_unido.zip"
        : "ElKrizKut_PDF_separados.zip";
      window.document.body.appendChild(anchor);
      anchor.click();
      anchor.remove();
      window.setTimeout(() => URL.revokeObjectURL(downloadUrl), 1000);
    } catch (error) {
      const reason = error instanceof Error ? error.message : "No se pudo crear el archivo ZIP.";
      setNotice(reason);
    } finally {
      setIsExporting(false);
      setExportProgress(0);
    }
  }

  function clearWorkspace() {
    setPages([]);
    setSources([]);
    setPreviewPageId(null);
    setEditingOsSourceId(null);
    setOsDraft("");
    setMergeOsCode("");
    setNotice("");
  }

  function requestModeChange(nextMode: OperationMode) {
    if (nextMode === operationMode || isLoading || isExporting) return;

    if (sources.length > 0 || pages.length > 0) {
      setPendingMode(nextMode);
      return;
    }

    setOperationMode(nextMode);
    setNotice("");
  }

  function confirmModeChange() {
    if (pendingMode) {
      clearWorkspace();
      setOperationMode(pendingMode);
    }
    setPendingMode(null);
  }

  return (
    <main className={`app-shell app-shell--${operationMode}`}>
      <header className="app-header">
        <span className="brand-mark" aria-hidden="true">EK</span>
        <div className="app-header-copy">
          <h1>ElKrizKut</h1>
          <p>{operationMode === "merge" ? "Combina documentos en un solo PDF." : "Separa, gira y descarga tus PDF."}</p>
        </div>
        <div className="mode-switch" role="group" aria-label="Modo de trabajo">
          <button
            type="button"
            className={`mode-switch__button ${operationMode === "split" ? "is-active" : ""}`}
            onClick={() => requestModeChange("split")}
            disabled={isLoading || isExporting}
            aria-pressed={operationMode === "split"}
          >
            Separar
          </button>
          <button
            type="button"
            className={`mode-switch__button ${operationMode === "merge" ? "is-active" : ""}`}
            onClick={() => requestModeChange("merge")}
            disabled={isLoading || isExporting}
            aria-pressed={operationMode === "merge"}
          >
            Unir
          </button>
        </div>
      </header>

      <section className="upload-panel" aria-label={operationMode === "merge" ? "Cargar PDF para unir" : "Cargar documentos PDF"}>
        <p className={`mode-description mode-description--${operationMode}`}>
          {operationMode === "merge"
            ? "Los documentos se unirán en el orden de la lista. Puedes reordenarlos antes de descargar."
            : "Cada página seleccionada se descargará como un PDF individual dentro de su carpeta."}
        </p>
        <Dropzone mode={operationMode} disabled={isLoading || isExporting} onFiles={handleFiles} />
        {isLoading && (
          <div className="status-message" role="status">
            <span className="loading-spinner" />
            <span>{loadingMessage}</span>
          </div>
        )}
        {notice && (
          <div className="notice-message" role="status">
            <span>{notice}</span>
            <button type="button" onClick={() => setNotice("")} aria-label="Cerrar aviso">×</button>
          </div>
        )}
      </section>

      {operationMode === "split" && sources.length > 0 && (
        <section className="workspace" aria-label="Páginas cargadas">
          <div className="workspace-summary">
            <p>
              {sources.length} PDF cargados · {pages.length} PDF individuales · {selectedCount} seleccionados
            </p>
            <WorkspaceActions
              disabled={isLoading || isExporting}
              allSelected={allSelected}
              onToggleAll={toggleAllPages}
              onRotateAll={rotateAllDocuments}
              onClear={clearWorkspace}
            />
          </div>

          <div className="document-list">
            {sources.map((source) => {
              const sourcePageGroup = pagesBySource.get(source.id);
              const documentPages = sourcePageGroup?.pages ?? [];
              const osYear = documentPages[0]?.periodCode.slice(0, 2) ?? getCurrentPeriodCode().slice(0, 2);

              return (
                <section className="document-group" key={source.id} aria-label={`Páginas de ${source.name}`}>
                  <header className="document-group__header">
                    <h2 title={source.name}>{source.name}</h2>
                    <p>{documentPages.length} páginas · cada una se exporta por separado</p>
                    <div className="document-group__actions">
                      <button
                        type="button"
                        className="text-button"
                        onClick={() => rotateDocument(source.id)}
                        disabled={isLoading || isExporting}
                      >
                        <span aria-hidden="true">↻</span>
                        {`Girar todas 90° · ${source.rotation}°`}
                      </button>
                      <button
                        type="button"
                        className="text-button"
                        onClick={() => startEditingOs(source)}
                        disabled={isLoading || isExporting}
                      >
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
                          onChange={(event) => setOsDraft(event.currentTarget.value.toUpperCase())}
                          aria-label={`Código OS para todas las páginas de ${source.name}`}
                        />
                      </label>
                      <div className="os-editor__actions">
                        <button type="button" className="text-button" onClick={() => saveOsCode(source)}>Guardar OS</button>
                        <button
                          type="button"
                          className="text-button text-button--muted"
                          onClick={() => { setEditingOsSourceId(null); setOsDraft(""); }}
                        >
                          Cancelar
                        </button>
                      </div>
                    </div>
                  )}

                  <div className="pages-grid">
                    {documentPages.map((page) => (
                      <PdfPageCard
                        mode="split"
                        key={page.id}
                        page={page}
                        rotation={(source.rotation + page.rotation) % 360}
                        folderName={createDocumentFolderName(page, source)}
                        outputFileName={createIndividualPdfName(page)}
                        isDisabled={isLoading || isExporting}
                        onPreview={openPreview}
                        onToggle={togglePage}
                        onRotate={rotatePage}
                      />
                    ))}
                  </div>
                </section>
              );
            })}
          </div>

          <PdfExportPanel
            message={selectedCount === 0 ? "Selecciona al menos una página" : `${selectedCount} páginas listas para descargar`}
            actionLabel="Descargar ZIP"
            processingLabel="Creando ZIP"
            isProcessing={isExporting}
            progress={exportProgress}
            disabled={selectedCount === 0 || isLoading}
            onAction={() => void downloadZip()}
          />
        </section>
      )}

      {operationMode === "merge" && sources.length > 0 && (
        <section className="workspace merge-workspace" aria-label="PDF preparados para unir">
          <div className="workspace-summary">
            <p>
              {sources.length} PDF · {totalSourcePageCount} páginas · se unirán en un archivo
            </p>
            <WorkspaceActions
              disabled={isLoading || isExporting}
              onClear={clearWorkspace}
            />
          </div>

          <label className="merge-os-field">
            <span>OS único para el PDF unido (opcional)</span>
            <input
              type="text"
              value={mergeOsCode}
              maxLength={32}
              placeholder="Ej. 11011D"
              onChange={(event) => setMergeOsCode(event.currentTarget.value.toUpperCase())}
              disabled={isLoading || isExporting}
            />
            <small>Se usará en la carpeta de salida. Si lo dejas vacío, la carpeta terminará en “OS-{getCurrentPeriodCode().slice(0, 2)}-”.</small>
          </label>

          <div className="merge-output-preview">
            <span>Salida</span>
            <strong>{createOutputFolderName(getCurrentPeriodCode(), "1", mergeOsCode)}</strong>
            <span>/</span>
            <strong>{createOutputPdfName(getCurrentPeriodCode(), "1")}</strong>
          </div>

          <MergeFileList
            sources={sources}
            disabled={isLoading || isExporting}
            onMove={moveSource}
          />

          <div className="merge-page-galleries">
            <div className="merge-page-galleries__toolbar">
              <p>Vista previa y giros</p>
              <button
                type="button"
                className="text-button"
                onClick={rotateAllDocuments}
                disabled={isLoading || isExporting}
              >
                ↻ Girar todos los PDF 90°
              </button>
            </div>
            {sources.map((source) => {
              const documentPages = pagesBySource.get(source.id)?.pages ?? [];

              return (
                <section className="merge-page-gallery" key={source.id} aria-label={`Miniaturas de ${source.name}`}>
                  <header className="merge-page-gallery__header">
                    <h3 title={source.name}>{source.name}</h3>
                    <div className="merge-page-gallery__actions">
                      <span>{documentPages.length} páginas · giro {source.rotation}°</span>
                      <button
                        type="button"
                        className="text-button"
                        onClick={() => rotateDocument(source.id)}
                        disabled={isLoading || isExporting}
                        aria-label={`Girar todas las páginas de ${source.name} 90 grados`}
                        title={`Girar documento · ${source.rotation}°`}
                      >
                        ↻ Girar este PDF
                      </button>
                    </div>
                  </header>
                  <div className="pages-grid merge-pages-grid">
                    {documentPages.map((page) => (
                      <PdfPageCard
                        mode="merge"
                        key={page.id}
                        page={page}
                        rotation={(source.rotation + page.rotation) % 360}
                        isDisabled={isLoading || isExporting}
                        onPreview={openPreview}
                        onRotate={rotatePage}
                      />
                    ))}
                  </div>
                </section>
              );
            })}
          </div>

          <PdfExportPanel
            message={`Se generará un PDF con ${totalSourcePageCount} páginas.`}
            actionLabel="Unir y descargar ZIP"
            processingLabel="Uniendo PDF"
            isProcessing={isExporting}
            progress={exportProgress}
            disabled={sources.length === 0 || isLoading}
            onAction={() => void downloadZip()}
          />
        </section>
      )}

      <footer className="app-footer">Programa creado por Christopher para poder agilizar los tiempos de recepcion 😜😜 </footer>

      {previewPage && previewSource && (
        <Suspense fallback={
          <div className="viewer-backdrop">
            <section className="viewer-modal" role="dialog" aria-modal="true" aria-label="Cargando vista previa">
              <div className="viewer-content">
                <p className="viewer-message" role="status">Preparando vista previa…</p>
              </div>
            </section>
          </div>
        }>
          <PdfViewerModal
            page={previewPage}
            fileBytes={previewSource.bytes}
            documentRotation={previewSource.rotation}
            onClose={() => setPreviewPageId(null)}
          />
        </Suspense>
      )}

      {pendingMode && (
        <ModeChangeConfirmModal
          nextMode={pendingMode}
          onCancel={() => setPendingMode(null)}
          onConfirm={confirmModeChange}
        />
      )}
    </main>
  );
}
