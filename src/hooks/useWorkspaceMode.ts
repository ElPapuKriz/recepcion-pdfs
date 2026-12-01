import { useCallback, useState } from "react";
import type { OperationMode } from "../types/operation-mode";

type WorkspaceModeOptions = {
  hasWorkspace: boolean;
  isBusy: boolean;
  clearWorkspace: () => void;
  clearNotice: () => void;
};

export function useWorkspaceMode({ hasWorkspace, isBusy, clearWorkspace, clearNotice }: WorkspaceModeOptions) {
  const [mode, setMode] = useState<OperationMode>("split");
  const [pendingMode, setPendingMode] = useState<OperationMode | null>(null);

  const requestModeChange = useCallback((nextMode: OperationMode) => {
    if (nextMode === mode || isBusy) return;

    if (hasWorkspace) {
      setPendingMode(nextMode);
      return;
    }

    setMode(nextMode);
    clearNotice();
  }, [clearNotice, hasWorkspace, isBusy, mode]);

  const confirmModeChange = useCallback(() => {
    if (pendingMode) {
      clearWorkspace();
      setMode(pendingMode);
    }
    setPendingMode(null);
  }, [clearWorkspace, pendingMode]);

  return {
    mode,
    pendingMode,
    actions: {
      requestModeChange,
      cancelModeChange: () => setPendingMode(null),
      confirmModeChange,
    },
  };
}
