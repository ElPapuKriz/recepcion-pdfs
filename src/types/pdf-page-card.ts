import type { PdfPageItem } from "./pdf";

type PdfPageCardBaseProps = {
  page: PdfPageItem;
  isDisabled: boolean;
  rotation: number;
  onPreview: (pageId: string) => void;
  onRotate: (pageId: string) => void;
};

export type PdfPageCardProps = PdfPageCardBaseProps & (
  | {
    mode: "split";
    folderName: string;
    outputFileName: string;
    onToggle: (pageId: string) => void;
  }
  | {
    mode: "merge";
  }
);
