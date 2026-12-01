import { useCallback, useMemo, useState } from "react";
import { validateOsCode } from "../lib/folderNaming";
import type { SourcePdf } from "../types/pdf";

type SetNotice = (message: string) => void;

export type PdfSourceActions = {
  addSource: (source: SourcePdf) => void;
  clearSources: () => void;
  rotateDocument: (sourceId: string) => void;
  rotateAllDocuments: () => void;
  moveSource: (sourceId: string, direction: -1 | 1) => void;
  startEditingOs: (source: SourcePdf) => void;
  updateOsDraft: (value: string) => void;
  saveOsCode: (source: SourcePdf) => void;
  cancelOsEdit: () => void;
};

export function usePdfSources(setNotice: SetNotice) {
  const [sources, setSources] = useState<SourcePdf[]>([]);
  const [editingOsSourceId, setEditingOsSourceId] = useState<string | null>(null);
  const [osDraft, setOsDraft] = useState("");

  const totalSourcePageCount = useMemo(
    () => sources.reduce((total, source) => total + source.pageCount, 0),
    [sources],
  );

  const addSource = useCallback((source: SourcePdf) => {
    setSources((current) => [...current, source]);
  }, []);

  const clearSources = useCallback(() => {
    setSources([]);
    setEditingOsSourceId(null);
    setOsDraft("");
  }, []);

  const rotateDocument = useCallback((sourceId: string) => {
    setSources((current) => current.map((source) => source.id === sourceId
      ? { ...source, rotation: (source.rotation + 90) % 360 }
      : source,
    ));
  }, []);

  const rotateAllDocuments = useCallback(() => {
    setSources((current) => current.map((source) => ({
      ...source,
      rotation: (source.rotation + 90) % 360,
    })));
  }, []);

  const moveSource = useCallback((sourceId: string, direction: -1 | 1) => {
    setSources((current) => {
      const currentIndex = current.findIndex((source) => source.id === sourceId);
      const targetIndex = currentIndex + direction;
      if (currentIndex < 0 || targetIndex < 0 || targetIndex >= current.length) return current;

      const reordered = [...current];
      [reordered[currentIndex], reordered[targetIndex]] = [reordered[targetIndex]!, reordered[currentIndex]!];
      return reordered;
    });
  }, []);

  const startEditingOs = useCallback((source: SourcePdf) => {
    setEditingOsSourceId(source.id);
    setOsDraft(source.osCode);
  }, []);

  const saveOsCode = useCallback((source: SourcePdf) => {
    const updatedSource = { ...source, osCode: osDraft.trim().toUpperCase() };
    const error = validateOsCode(updatedSource);
    if (error) {
      setNotice(error);
      return;
    }

    setSources((current) => current.map((item) => item.id === source.id ? updatedSource : item));
    setEditingOsSourceId(null);
    setOsDraft("");
  }, [osDraft, setNotice]);

  const cancelOsEdit = useCallback(() => {
    setEditingOsSourceId(null);
    setOsDraft("");
  }, []);

  return {
    sources,
    totalSourcePageCount,
    editingOsSourceId,
    osDraft,
    actions: {
      addSource,
      clearSources,
      rotateDocument,
      rotateAllDocuments,
      moveSource,
      startEditingOs,
      updateOsDraft: setOsDraft,
      saveOsCode,
      cancelOsEdit,
    },
  };
}
