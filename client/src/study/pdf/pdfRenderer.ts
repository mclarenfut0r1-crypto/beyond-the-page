import { getDocument, GlobalWorkerOptions } from "pdfjs-dist";
import workerUrl from "pdfjs-dist/build/pdf.worker.min.mjs?url";

GlobalWorkerOptions.workerSrc = workerUrl;
// Vite imports assets at build time. These requests fetch only our bundled library assets,
// never the selected PDF, never a PDF-supplied URL, and never a scripting runtime.
const fontAssets = import.meta.glob<string>(
  "../../../../node_modules/pdfjs-dist/standard_fonts/*.{pfb,ttf}",
  { eager: true, query: "?url&no-inline", import: "default" }
);
const cmapAssets = import.meta.glob<string>(
  "../../../../node_modules/pdfjs-dist/cmaps/*.bcmap",
  { eager: true, query: "?url&no-inline", import: "default" }
);
const wasmAssets = import.meta.glob<string>(
  "../../../../node_modules/pdfjs-dist/wasm/{openjpeg,jbig2,qcms_bg}.wasm",
  { eager: true, query: "?url&no-inline", import: "default" }
);
const assets: Record<string, Record<string, string>> = {};
for (const [kind, files] of Object.entries({
  standardFontDataUrl: fontAssets,
  cMapUrl: cmapAssets,
  wasmUrl: wasmAssets,
})) {
  assets[kind] = Object.fromEntries(
    Object.entries(files).map(([path, url]) => [path.split("/").at(-1)!, url])
  );
}
class BundledBinaryDataFactory {
  async fetch({ kind, filename }: { kind: string; filename: string }) {
    const url = assets[kind]?.[filename];
    if (!url)
      throw new Error(`Unsupported PDF rendering resource: ${filename}`);
    const response = await fetch(url, { credentials: "same-origin" });
    if (!response.ok)
      throw new Error("A bundled PDF rendering resource could not be loaded.");
    return new Uint8Array(await response.arrayBuffer());
  }
}

export function loadPdf(bytes: ArrayBuffer) {
  // Copy, since PDF.js transfers its buffer to its worker; retain the full original for export.
  // Canvas only: no iframe, HTML annotation layer, links, attachments, XFA, or scripting manager.
  return getDocument({
    data: new Uint8Array(bytes.slice(0)),
    enableXfa: false,
    useWorkerFetch: false,
    BinaryDataFactory: BundledBinaryDataFactory,
    useSystemFonts: true,
    maxImageSize: 25_000_000,
    canvasMaxAreaInBytes: 64 * 1024 * 1024,
    stopAtErrors: true,
  });
}
