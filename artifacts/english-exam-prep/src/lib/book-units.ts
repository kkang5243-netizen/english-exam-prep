import * as pdfjs from "pdfjs-dist";
import workerUrl from "pdfjs-dist/build/pdf.worker.min.mjs?url";
import { PDFDocument } from "pdf-lib";

// 교재 PDF 한 권을 브라우저 안에서 읽고, 유닛별 쪽 범위를 찾고, 유닛만 잘라 작은 PDF로 만든다.
// 서버에는 유닛 PDF만 올라가므로 교재 전체 크기 제한(12MB)에 걸리지 않는다.

pdfjs.GlobalWorkerOptions.workerSrc = workerUrl;

export const MAX_UNIT_BYTES = 12 * 1024 * 1024;

export interface BookPage {
  number: number; // 1-based
  text: string;
}

export interface BookUnit {
  key: string;
  name: string;
  start: number; // 1-based, inclusive
  end: number;
  hint: string;
}

export interface LoadedBook {
  bytes: Uint8Array;
  pageCount: number;
  pages: BookPage[];
  hasText: boolean;
  doc: pdfjs.PDFDocumentProxy;
}

export async function loadBook(file: File, onProgress: (done: number, total: number) => void): Promise<LoadedBook> {
  const bytes = new Uint8Array(await file.arrayBuffer());
  // pdf.js takes ownership of the buffer it is given, so hand it a copy.
  const doc = await pdfjs.getDocument({ data: bytes.slice() }).promise;
  const pages: BookPage[] = [];
  for (let n = 1; n <= doc.numPages; n += 1) {
    let text = "";
    try {
      const page = await doc.getPage(n);
      const content = await page.getTextContent();
      text = content.items
        .map((item) => ("str" in item ? item.str : ""))
        .join(" ")
        .replace(/\s+/g, " ")
        .trim();
      page.cleanup();
    } catch {
      text = "";
    }
    pages.push({ number: n, text });
    if (n % 5 === 0 || n === doc.numPages) onProgress(n, doc.numPages);
  }
  const withText = pages.filter((p) => p.text.length > 40).length;
  return { bytes, pageCount: doc.numPages, pages, hasText: withText >= Math.max(1, doc.numPages * 0.3), doc };
}

const HEADING = /\b(Unit|UNIT|Lesson|LESSON|Chapter|CHAPTER|Part|PART)\s*[-.:#]?\s*0?(\d{1,2})(?!\d)/g;
const LABELS: Record<string, string> = { unit: "Unit", lesson: "Lesson", chapter: "Chapter", part: "Part" };

/** Find where each Unit/Lesson/Chapter/Part starts, else read the contents page. */
export function detectUnits(book: { pages: BookPage[]; pageCount: number }): BookUnit[] {
  const byHeading = detectByHeading(book);
  if (byHeading.length >= 2) return byHeading;
  const byContents = detectByContents(book);
  return byContents.length >= 2 ? byContents : byHeading;
}

function detectByHeading(book: { pages: BookPage[]; pageCount: number }): BookUnit[] {
  type Start = { page: number; label: string; n: number; hint: string };
  const candidates: Start[] = [];
  for (const page of book.pages) {
    const all = [...page.text.matchAll(HEADING)];
    const distinct = new Set(all.map((m) => `${m[1].toLowerCase()}${Number(m[2])}`));
    if (distinct.size >= 3) continue; // 목차 page lists many units
    const top = page.text.slice(0, 300);
    const m = new RegExp(HEADING.source).exec(top);
    if (!m) continue;
    const label = LABELS[m[1].toLowerCase()];
    const after = top.slice((m.index ?? 0) + m[0].length).replace(/^[\s:.\-|·]+/, "");
    candidates.push({ page: page.number, label, n: Number(m[2]), hint: after.slice(0, 60).trim() });
  }
  if (!candidates.length) return [];
  // Use the label the book uses most (Unit vs Lesson ...), so "Part" inside a unit doesn't split it.
  const counts = new Map<string, number>();
  for (const c of candidates) counts.set(c.label, (counts.get(c.label) ?? 0) + 1);
  const label = [...counts.entries()].sort((a, b) => b[1] - a[1])[0][0];
  const starts: Start[] = [];
  for (const c of candidates) {
    if (c.label !== label) continue;
    const last = starts[starts.length - 1];
    if (last && c.n <= last.n) continue; // same unit continues on later pages
    starts.push(c);
  }
  return finish(starts.map((s) => ({ name: `${s.label} ${s.n}`, start: s.page, hint: s.hint })), book.pageCount);
}

type Entry = { n: number; title: string; printed: number };

/**
 * Read "01 Psychology Nature vs. Nurture 16  02 Culture Use of Fire 20 ..." from the contents pages.
 * Two-column contents come out of the PDF in column order, so collect every "number title page"
 * and then keep 1, 2, 3 ... in order while the page numbers keep growing.
 */
function readContents(text: string): Entry[] {
  const tokens = text.split(/\s+/).filter(Boolean);
  const isNum = (t: string) => /^\d{1,3}$/.test(t);
  const found = new Map<number, Entry>();
  for (let i = 0; i < tokens.length; i += 1) {
    if (!isNum(tokens[i]) || tokens[i].length > 2) continue;
    let k = i + 1;
    while (k < tokens.length && !isNum(tokens[k])) k += 1;
    if (k >= tokens.length || k === i + 1) continue;
    const n = Number(tokens[i]);
    const printed = Number(tokens[k]);
    if (n >= 1 && printed > 0 && !found.has(n)) found.set(n, { n, title: tokens.slice(i + 1, k).join(" "), printed });
    i = k; // the page number can't start the next entry
  }
  const entries: Entry[] = [];
  for (let n = 1; found.has(n); n += 1) {
    const e = found.get(n)!;
    if (entries.length && e.printed <= entries[entries.length - 1].printed) break;
    entries.push(e);
  }
  return entries;
}

const STOP = new Set(["with", "from", "that", "this", "your", "what", "when", "into", "about", "their", "there"]);
function titleWords(title: string): string[] {
  return (title.match(/[A-Za-z][A-Za-z'-]{3,}/g) ?? []).map((w) => w.toLowerCase()).filter((w) => !STOP.has(w));
}

function detectByContents(book: { pages: BookPage[]; pageCount: number }): BookUnit[] {
  const tocIndex = book.pages.findIndex((p, i) => i < 40 && /\b(CONTENTS|Contents)\b|목차|차례/.test(p.text.slice(0, 200)));
  if (tocIndex < 0) return [];
  // Contents may continue on the next pages.
  const text = book.pages.slice(tocIndex, tocIndex + 3).map((p) => p.text).join(" ");
  const entries = readContents(text);
  if (entries.length < 2) return [];

  // printed page + offset = PDF page. Pick the offset where the unit pages carry the unit's title words.
  const pageText = (n: number) => (book.pages[n - 1]?.text ?? "").toLowerCase();
  let best = { offset: 0, score: -1 };
  for (let offset = -10; offset <= 40; offset += 1) {
    let score = 0;
    for (const e of entries.slice(0, 8)) {
      const n = e.printed + offset;
      if (n <= tocIndex + 1 || n > book.pageCount) continue;
      const head = pageText(n).slice(0, 400);
      const words = titleWords(e.title);
      const hits = words.filter((w) => head.includes(w)).length;
      const numberShown = new RegExp(`(^|\\s)0?${e.n}(\\s|$)`).test(head);
      if (hits >= Math.min(2, words.length) && words.length) score += numberShown ? 2 : 1;
    }
    if (score > best.score) best = { offset, score };
  }
  if (best.score <= 0) return [];
  const starts = entries
    .map((e) => ({ name: `${String(e.n).padStart(2, "0")} ${e.title}`.slice(0, 60), start: e.printed + best.offset, hint: e.title }))
    .filter((s) => s.start >= 1 && s.start <= book.pageCount);
  return finish(starts, book.pageCount);
}

/** Ends are the page before the next start; the last unit gets the usual unit length, not the whole appendix. */
function finish(starts: { name: string; start: number; hint: string }[], pageCount: number): BookUnit[] {
  const lengths = starts.slice(1).map((s, i) => s.start - starts[i].start).filter((n) => n > 0).sort((a, b) => a - b);
  const median = lengths.length ? lengths[Math.floor(lengths.length / 2)] : 0;
  return starts.map((s, i) => {
    let end = i + 1 < starts.length ? starts[i + 1].start - 1 : pageCount;
    if (i + 1 === starts.length && median && end - s.start + 1 > median * 1.5) end = Math.min(pageCount, s.start + median - 1);
    return { key: `${s.name}-${s.start}`, name: s.name, start: s.start, end: Math.max(s.start, end), hint: s.hint };
  });
}

export function splitEvery(pageCount: number, every: number, from = 1): BookUnit[] {
  const units: BookUnit[] = [];
  const size = Math.max(1, Math.floor(every));
  for (let start = Math.max(1, from), n = 1; start <= pageCount; start += size, n += 1) {
    units.push({ key: `chunk-${start}`, name: `Unit ${n}`, start, end: Math.min(pageCount, start + size - 1), hint: "" });
  }
  return units;
}

export function pageHint(book: LoadedBook, page: number): string {
  return book.pages[page - 1]?.text.slice(0, 80) ?? "";
}

let cachedSource: { bytes: Uint8Array; doc: Promise<PDFDocument> } | null = null;

/** Copy the unit's pages as they are (small, keeps the text layer). Fails on some real-world PDFs. */
async function copyUnit(book: LoadedBook, start: number, end: number): Promise<Blob> {
  if (!cachedSource || cachedSource.bytes !== book.bytes) {
    cachedSource = { bytes: book.bytes, doc: PDFDocument.load(book.bytes, { ignoreEncryption: true, throwOnInvalidObject: false }) };
  }
  const source = await cachedSource.doc;
  // Encrypted pages would be copied still scrambled, so use the picture version for those.
  if (source.isEncrypted) throw new Error("encrypted");
  if (source.getPageCount() < end) throw new Error("page tree is incomplete");
  const out = await PDFDocument.create();
  const indices = Array.from({ length: end - start + 1 }, (_, i) => start - 1 + i);
  const copied = await out.copyPages(source, indices);
  copied.forEach((page) => out.addPage(page));
  const saved = await out.save();
  return new Blob([saved as BlobPart], { type: "application/pdf" });
}

function canvasToJpeg(canvas: HTMLCanvasElement, quality: number): Promise<Uint8Array> {
  return new Promise((resolve, reject) => {
    canvas.toBlob((blob) => {
      if (!blob) { reject(new Error("쪽 그림을 만들지 못했습니다.")); return; }
      void blob.arrayBuffer().then((buf) => resolve(new Uint8Array(buf)), reject);
    }, "image/jpeg", quality);
  });
}

/**
 * Fallback: draw each page with pdf.js (which reads almost any PDF) and put the
 * pictures into a new PDF. The passage is then read from the images.
 */
async function rasterUnit(book: LoadedBook, start: number, end: number, targetWidth: number, quality: number): Promise<Blob> {
  const out = await PDFDocument.create();
  for (let n = start; n <= end; n += 1) {
    const page = await book.doc.getPage(n);
    const base = page.getViewport({ scale: 1 });
    const viewport = page.getViewport({ scale: Math.min(3, targetWidth / base.width) });
    const canvas = document.createElement("canvas");
    canvas.width = Math.ceil(viewport.width);
    canvas.height = Math.ceil(viewport.height);
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("이 브라우저에서 쪽 그림을 만들 수 없습니다.");
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    await page.render({ canvasContext: ctx, viewport }).promise;
    page.cleanup();
    const jpg = await out.embedJpg(await canvasToJpeg(canvas, quality));
    const pdfPage = out.addPage([base.width, base.height]);
    pdfPage.drawImage(jpg, { x: 0, y: 0, width: base.width, height: base.height });
    canvas.width = 0;
    canvas.height = 0;
  }
  const saved = await out.save();
  return new Blob([saved as BlobPart], { type: "application/pdf" });
}

export async function cutUnit(book: LoadedBook, start: number, end: number): Promise<Blob> {
  if (start < 1 || end > book.pageCount || start > end) {
    throw new Error(`쪽 범위가 올바르지 않습니다 (이 교재는 1~${book.pageCount}쪽).`);
  }
  try {
    const blob = await copyUnit(book, start, end);
    if (blob.size <= MAX_UNIT_BYTES) return blob;
  } catch {
    // fall through to the picture version
  }
  // Clear pictures first; shrink only if the unit is still over the upload limit.
  for (const [width, quality] of [[1500, 0.8], [1200, 0.7], [1000, 0.6]] as const) {
    const blob = await rasterUnit(book, start, end, width, quality);
    if (blob.size <= MAX_UNIT_BYTES || width === 1000) return blob;
  }
  throw new Error("unreachable");
}

export async function renderThumb(book: LoadedBook, page: number, width = 110): Promise<string> {
  const p = await book.doc.getPage(page);
  const base = p.getViewport({ scale: 1 });
  const viewport = p.getViewport({ scale: width / base.width });
  const canvas = document.createElement("canvas");
  canvas.width = Math.ceil(viewport.width);
  canvas.height = Math.ceil(viewport.height);
  const ctx = canvas.getContext("2d");
  if (!ctx) return "";
  await p.render({ canvasContext: ctx, viewport }).promise;
  p.cleanup();
  return canvas.toDataURL("image/jpeg", 0.7);
}
