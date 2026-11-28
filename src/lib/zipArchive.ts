import type JSZip from "jszip";

export async function createZipArchive(): Promise<JSZip> {
  const { default: JSZip } = await import("jszip");
  return new JSZip();
}

export function generateZipBlob(
  zip: JSZip,
  completedWorkPercent: number,
  onProgress: (percent: number) => void,
): Promise<Blob> {
  return zip.generateAsync(
    {
      type: "blob",
      compression: "DEFLATE",
      compressionOptions: { level: 6 },
    },
    (metadata) => {
      const remainingPercent = 100 - completedWorkPercent;
      onProgress(completedWorkPercent + Math.round(metadata.percent * remainingPercent / 100));
    },
  );
}
