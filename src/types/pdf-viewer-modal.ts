import type { PdfPageItem } from "./pdf";

export type PdfViewerModalProps = {
  page: PdfPageItem;
  fileBytes: Uint8Array;
  documentRotation: number;
  onClose: () => void;
};
