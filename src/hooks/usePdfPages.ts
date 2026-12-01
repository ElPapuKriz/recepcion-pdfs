import { useCallback, useMemo, useState } from "react";
import type { PdfPageItem } from "../types/pdf";

export type PdfPageActions = {
  addPages: (pages: PdfPageItem[]) => void;
  applyThumbnailBatch: (thumbnails: Map<string, string>) => void;
  clearPages: () => void;
  togglePage: (pageId: string) => void;
  toggleAllPages: () => void;
  rotatePage: (pageId: string) => void;
  openPreview: (pageId: string) => void;
  closePreview: () => void;
};

export function usePdfPages() {
  const [pages, setPages] = useState<PdfPageItem[]>([]);
  const [previewPageId, setPreviewPageId] = useState<string | null>(null);

  // Deriva los grupos de la galería y el total seleccionado desde un único estado de páginas.
  const { pagesBySource, selectedCount } = useMemo(() => {
    const groupedPages = new Map<string, PdfPageItem[]>();
    let selectedCount = 0;

    for (const page of pages) {
      const sourcePages = groupedPages.get(page.sourceId) ?? [];
      sourcePages.push(page);
      groupedPages.set(page.sourceId, sourcePages);
      if (page.selected) selectedCount += 1;
    }

    return { pagesBySource: groupedPages, selectedCount };
  }, [pages]);

  const addPages = useCallback((newPages: PdfPageItem[]) => {
    setPages((current) => [...current, ...newPages]);
  }, []);

  const applyThumbnailBatch = useCallback((thumbnails: Map<string, string>) => {
    setPages((current) => current.map((page) => {
      const thumbnailUrl = thumbnails.get(page.id);
      return thumbnailUrl ? { ...page, thumbnailUrl } : page;
    }));
  }, []);

  const clearPages = useCallback(() => {
    setPages([]);
    setPreviewPageId(null);
  }, []);

  const togglePage = useCallback((pageId: string) => {
    setPages((current) => current.map((page) =>
      page.id === pageId ? { ...page, selected: !page.selected } : page,
    ));
  }, []);

  const toggleAllPages = useCallback(() => {
    const selectAll = pages.length > 0 && selectedCount !== pages.length;
    setPages((current) => current.map((page) => ({ ...page, selected: selectAll })));
  }, [pages.length, selectedCount]);

  const rotatePage = useCallback((pageId: string) => {
    setPages((current) => current.map((page) => page.id === pageId
      ? { ...page, rotation: (page.rotation + 90) % 360 }
      : page,
    ));
  }, []);

  const openPreview = useCallback((pageId: string) => setPreviewPageId(pageId), []);
  const closePreview = useCallback(() => setPreviewPageId(null), []);
  const previewPage = pages.find((page) => page.id === previewPageId) ?? null;

  return {
    pages,
    pagesBySource,
    selectedCount,
    totalPageCount: pages.length,
    allSelected: pages.length > 0 && selectedCount === pages.length,
    previewPage,
    actions: { addPages, applyThumbnailBatch, clearPages, togglePage, toggleAllPages, rotatePage, openPreview, closePreview },
  };
}
