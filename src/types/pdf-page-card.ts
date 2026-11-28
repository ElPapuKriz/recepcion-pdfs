import type { PdfPageItem } from "./pdf";

export type PdfPageCardProps = {
  page: PdfPageItem;
  folderName: string;
  outputFileName: string;
  isDisabled: boolean;
  rotation: number;
  onPreview: (pageId: string) => void;
  onToggle: (pageId: string) => void;
  onRotate: (pageId: string) => void;
};
