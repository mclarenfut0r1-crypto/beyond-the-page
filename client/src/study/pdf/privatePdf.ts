export const MAX_PDF_BYTES = 40 * 1024 * 1024;
export const GRID = 1000;
const DB_NAME = "marginotes-private-pdf-v1";
const STORE = "documents";
export type StoredPdf = {
  accountKey: string;
  name: string;
  bytes: ArrayBuffer;
  fingerprint: string;
  originalGuide: boolean;
};

export async function fingerprintPdf(bytes: ArrayBuffer): Promise<string> {
  if (!globalThis.crypto?.subtle)
    throw new Error(
      "This browser needs a secure connection to fingerprint a PDF safely."
    );
  const digest = await crypto.subtle.digest("SHA-256", bytes);
  return Array.from(new Uint8Array(digest), b =>
    b.toString(16).padStart(2, "0")
  ).join("");
}

export function validatePdfBytes(bytes: ArrayBuffer) {
  if (!bytes.byteLength || bytes.byteLength > MAX_PDF_BYTES)
    throw new Error("Choose a PDF smaller than 40 MB.");
  const header = new TextDecoder("ascii").decode(bytes.slice(0, 8));
  if (!/^%PDF-\d\.\d/.test(header))
    throw new Error(
      "This file does not have a valid PDF header. Choose a genuine PDF, not a renamed file."
    );
}

export async function readPdfFile(file: File): Promise<ArrayBuffer> {
  if (file.size > MAX_PDF_BYTES || !file.size)
    throw new Error("Choose a PDF smaller than 40 MB.");
  if (
    !/\.pdf$/i.test(file.name) ||
    (file.type &&
      ![
        "application/pdf",
        "application/x-pdf",
        "application/octet-stream",
      ].includes(file.type))
  ) {
    throw new Error("Choose a .pdf file with a PDF file type.");
  }
  const bytes = await file.arrayBuffer();
  validatePdfBytes(bytes);
  return bytes;
}

export function sourceKey(fingerprint: string, page: number) {
  return `pdf:${fingerprint}:${page}`;
}

export function markerLabel(note: { id: string; quote: string }): string {
  const saved = note.quote.match(/^PDF page \d+ · marker (\d+)\b/);
  if (saved) return saved[1];
  // Legacy/imported notes have a stable identifier even if their quote was edited.
  // Use the complete identifier rather than an array index that changes on deletion.
  return note.id;
}
export function nextMarkerNumber(notes: { quote: string }[]): number {
  return (
    notes.reduce((largest, note) => {
      const match = note.quote.match(/^PDF page \d+ · marker (\d+)\b/);
      const value = match ? Number(match[1]) : 0;
      return Number.isSafeInteger(value) ? Math.max(largest, value) : largest;
    }, 0) + 1
  );
}

// Normalized, top-left integer grid. Persist this integer in Note.at, not a text offset.
export function encodePosition(x: number, y: number): number {
  const clamp = (n: number) =>
    Math.max(
      0,
      Math.min(GRID, Math.round(Number.isFinite(n) ? n * GRID : GRID / 2))
    );
  return clamp(y) * (GRID + 1) + clamp(x);
}
export function decodePosition(at?: number): { x: number; y: number } {
  if (!Number.isInteger(at) || at! < 0 || at! > GRID * (GRID + 1) + GRID)
    return { x: 0.5, y: 0.5 };
  return {
    x: (at! % (GRID + 1)) / GRID,
    y: Math.floor(at! / (GRID + 1)) / GRID,
  };
}

async function database(): Promise<IDBDatabase> {
  if (!globalThis.indexedDB)
    throw new Error(
      "Private browser storage is unavailable. PDF import requires IndexedDB; try a regular browser window."
    );
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, 1);
    request.onupgradeneeded = () =>
      request.result.createObjectStore(STORE, { keyPath: "accountKey" });
    request.onsuccess = () => resolve(request.result);
    request.onerror = () =>
      reject(
        new Error(
          "Could not open private PDF storage. Check browser storage permissions."
        )
      );
    request.onblocked = () =>
      reject(
        new Error(
          "Private PDF storage is blocked by another tab. Close that tab and retry."
        )
      );
  });
}

export async function readPrivatePdf(
  accountKey: string
): Promise<StoredPdf | undefined> {
  const db = await database();
  try {
    return await new Promise((resolve, reject) => {
      const tx = db.transaction(STORE, "readonly");
      const request = tx.objectStore(STORE).get(accountKey);
      request.onsuccess = () =>
        resolve(request.result as StoredPdf | undefined);
      request.onerror = () =>
        reject(new Error("Could not restore your private PDF."));
    });
  } finally {
    db.close();
  }
}

export async function writePrivatePdf(record: StoredPdf): Promise<void> {
  if (!record.accountKey)
    throw new Error(
      "Sign in or choose your private account before saving a PDF."
    );
  const db = await database();
  try {
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE, "readwrite");
      tx.objectStore(STORE).put(record);
      tx.oncomplete = () => resolve();
      tx.onabort = tx.onerror = () =>
        reject(
          new Error(
            "Could not save this PDF privately. Browser storage may be full. The previous PDF has not been replaced."
          )
        );
    });
  } finally {
    db.close();
  }
}

export async function removePrivatePdf(accountKey: string): Promise<void> {
  const db = await database();
  try {
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE, "readwrite");
      tx.objectStore(STORE).delete(accountKey);
      tx.oncomplete = () => resolve();
      tx.onabort = tx.onerror = () =>
        reject(new Error("Could not remove the private PDF. Please retry."));
    });
  } finally {
    db.close();
  }
}
