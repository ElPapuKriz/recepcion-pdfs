export type SourcePdf = {
  id: string;
  name: string;
  bytes: Uint8Array;
  pageCount: number;
  rotation: number;
  osCode: string;
};

export type PdfPageItem = {
  id: string;
  sourceId: string;
  sourceName: string;
  pageNumber: number;
  selected: boolean;
  rotation: number;
  thumbnailUrl: string;
  periodCode: string;
  sequenceNumber: string;
};
