import { customFetch } from "./custom-fetch";
import { getExtractWorksheetPassageUrl } from "./generated/api";
import type { ExtractPassageResult } from "./generated/api.schemas";

// Keep binary upload handling outside generated files: codegen serializes a Blob as JSON.
export function extractPassageFromFile({
  file, fileName, fileType,
}: {
  file: Blob;
  fileName: string;
  fileType: "image/png" | "image/jpeg" | "image/webp" | "application/pdf";
}): Promise<ExtractPassageResult> {
  return customFetch<ExtractPassageResult>(getExtractWorksheetPassageUrl(), {
    method: "POST",
    headers: {
      "Content-Type": "application/octet-stream",
      "X-File-Name": encodeURIComponent(fileName),
      "X-File-Type": fileType,
    },
    body: file,
  });
}
