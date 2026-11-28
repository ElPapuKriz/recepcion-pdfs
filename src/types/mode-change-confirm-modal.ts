import type { OperationMode } from "./operation-mode";

export type ModeChangeConfirmModalProps = {
  nextMode: OperationMode;
  onCancel: () => void;
  onConfirm: () => void;
};
