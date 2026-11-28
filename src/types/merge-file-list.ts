import type { SourcePdf } from "./pdf";

export type MergeFileListProps = {
  sources: SourcePdf[];
  disabled: boolean;
  onMove: (sourceId: string, direction: -1 | 1) => void;
};
