export type PdfExportPanelProps = {
  message: string;
  actionLabel: string;
  processingLabel: string;
  isProcessing: boolean;
  progress: number;
  disabled: boolean;
  onAction: () => void;
};
