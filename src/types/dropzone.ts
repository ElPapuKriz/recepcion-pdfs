import type { OperationMode } from "./operation-mode";

export type DropzoneProps = {
  disabled: boolean;
  mode: OperationMode;
  onFiles: (files: File[]) => void;
};
