import { lazy, Suspense, useCallback, useMemo, useState } from "react";
import Dropzone from "../components/Dropzone";
import PdfPageCard from "../components/PdfPageCard";
import { createDocumentFolderName, createIndividualPdfName, getCurrentPeriodCode, getNextSequence, validateOsCode } from "../lib/folderNaming";
import type { PdfPageItem, SourcePdf } from "../types/pdf";

const THUMBNAIL_UPDATE_BATCH_SIZE = 8;
const PdfViewerModal = lazy(() => import("../components/PdfViewerModal"));

export default function HomePage() {
  const [sources, setSources] = useState<SourcePdf[]>([]);
  const [pages, setPages] = useState<PdfPageItem[]>([]);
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
      const [{ countPdfPages }, { createPagePlaceholder, openPdfPreview, renderPageThumbnail }] = await Promise.all([
        import("../lib/pdfDocument"),
        import("../lib/pdfPreview"),
      ]);

      for (const [fileIndex, file] of pdfFiles.entries()) {
        let previewDocument: Awaited<ReturnType<typeof openPdfPreview>> | null = null;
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

          const initialPages: PdfPageItem[] = Array.from({ length: pageCount }, (_, index) => ({
            id: crypto.randomUUID(),
            sourceId: source!.id,
            sourceName: file.name,
            pageNumber: index + 1,
            selected: true,
            rotation: 0,
            thumbnailUrl: createPagePlaceholder(index + 1),
            periodCode,
            sequenceNumber: String(nextSequence++),
          }));

          // Show the document and all of its pages before opening the thumbnail renderer.
          setSources((current) => [...current, source!]);
          setPages((current) => [...current, ...initialPages]);
          processedFiles += 1;

          setLoadingMessage(`Generando vistas previas · ${file.name}`);
          try {
            previewDocument = await openPdfPreview(bytes);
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
                const thumbnailUrl = await renderPageThumbnail(previewDocument, page.pageNumber);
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
    if (selectedCount === 0 || isExporting) return;

    setIsExporting(true);
    setExportProgress(0);
    setNotice("");

    try {
      const { buildPdfZip } = await import("../lib/pdfExport");
      const zipBlob = await buildPdfZip(sources, pages, setExportProgress);
      const downloadUrl = URL.createObjectURL(zipBlob);
      const anchor = window.document.createElement("a");
      anchor.href = downloadUrl;
      anchor.download = "ElKrizKut_PDF_separados.zip";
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
    setNotice("");
  }

  return (
    <main className="app-shell">
      <header className="app-header">
        <span className="brand-mark" aria-hidden="true">EK</span>
        <h1>ElKrizKut</h1>
        <p>Separa, gira y descarga tus PDF.</p>
      </header>

      <section className="upload-panel" aria-label="Cargar documentos PDF">
        <Dropzone disabled={isLoading || isExporting} onFiles={handleFiles} />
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

      {sources.length > 0 && (
        <section className="workspace" aria-label="Páginas cargadas">
          <div className="workspace-summary">
            <p>
              {sources.length} PDF cargados · {pages.length} PDF individuales · {selectedCount} seleccionados
            </p>
            <div className="workspace-actions">
              <button type="button" className="text-button" onClick={toggleAllPages} disabled={isLoading || isExporting}>
                {allSelected ? "Quitar selección" : "Seleccionar todas"}
              </button>
              <button type="button" className="text-button" onClick={rotateAllDocuments} disabled={isLoading || isExporting}>
                ↻ Girar todos 90°
              </button>
              <button
                type="button"
                className="text-button text-button--muted"
                onClick={clearWorkspace}
                disabled={isLoading || isExporting}
                title="Limpia este lote; el siguiente comenzará la secuencia IE desde 1."
              >
                Limpiar
              </button>
            </div>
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

          <div className="export-panel">
            <p>{selectedCount === 0 ? "Selecciona al menos una página" : `${selectedCount} páginas listas para descargar`}</p>
            <button
              type="button"
              className="button button--primary"
              onClick={() => void downloadZip()}
              disabled={selectedCount === 0 || isExporting || isLoading}
            >
              {isExporting ? `Creando ZIP · ${exportProgress}%` : "Descargar ZIP"}
            </button>
            {isExporting && <div className="export-progress" style={{ width: `${exportProgress}%` }} />}
          </div>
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
    </main>
  );
}
