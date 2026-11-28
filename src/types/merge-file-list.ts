import type { SourcePdf } from "./pdf";

export type MergeFileListProps = {
  sources: SourcePdf[];
  disabled: boolean;
  onRotate: (sourceId: string) => void;
  onMove: (sourceId: string, direction: -1 | 1) => void;
};
