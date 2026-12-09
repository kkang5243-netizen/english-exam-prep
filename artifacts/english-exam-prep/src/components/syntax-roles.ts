import type { SyntaxItem } from "@workspace/api-client-react";

export type RoleInfo = {
  label: string;
  /** Short tag printed under the phrase */
  tag: string;
  name: string;
  /** Card group (IO/DO → O, OC → C) used by the 5-box summary grid */
  group: "S" | "V" | "O" | "C" | "M";
  box: string;
  mark: string;
  line: string;
  tagColor: string;
};

const BLUE = { box: "bg-blue-50 border-blue-200 text-blue-800", mark: "bg-blue-100 text-blue-900", line: "border-blue-500", tagColor: "text-blue-700" };
const RED = { box: "bg-red-50 border-red-200 text-red-800", mark: "bg-red-100 text-red-900", line: "border-red-500", tagColor: "text-red-700" };
const GREEN = { box: "bg-green-50 border-green-200 text-green-800", mark: "bg-green-100 text-green-900", line: "border-green-600", tagColor: "text-green-700" };
const TEAL = { box: "bg-teal-50 border-teal-200 text-teal-800", mark: "bg-teal-100 text-teal-900", line: "border-teal-600", tagColor: "text-teal-700" };
const EMERALD = { box: "bg-emerald-50 border-emerald-200 text-emerald-800", mark: "bg-emerald-100 text-emerald-900", line: "border-emerald-700", tagColor: "text-emerald-800" };
const PURPLE = { box: "bg-purple-50 border-purple-200 text-purple-800", mark: "bg-purple-100 text-purple-900", line: "border-purple-500", tagColor: "text-purple-700" };
const FUCHSIA = { box: "bg-fuchsia-50 border-fuchsia-200 text-fuchsia-800", mark: "bg-fuchsia-100 text-fuchsia-900", line: "border-fuchsia-500", tagColor: "text-fuchsia-700" };
const ORANGE = { box: "bg-orange-50 border-orange-200 text-orange-800", mark: "bg-orange-100 text-orange-900", line: "border-orange-500", tagColor: "text-orange-700" };

/** All roles, in display order. */
export const ALL_ROLES: RoleInfo[] = [
  { label: "S", tag: "S", name: "주어", group: "S", ...BLUE },
  { label: "V", tag: "V", name: "동사", group: "V", ...RED },
  { label: "O", tag: "O", name: "목적어", group: "O", ...GREEN },
  { label: "IO", tag: "I.O", name: "간접목적어", group: "O", ...TEAL },
  { label: "DO", tag: "D.O", name: "직접목적어", group: "O", ...EMERALD },
  { label: "C", tag: "C", name: "주격보어", group: "C", ...PURPLE },
  { label: "OC", tag: "O.C", name: "목적격보어", group: "C", ...FUCHSIA },
  { label: "M", tag: "M", name: "수식어", group: "M", ...ORANGE },
];

export function roleOf(label?: string): RoleInfo | undefined {
  if (!label) return undefined;
  return ALL_ROLES.find((r) => r.label === label.trim().toUpperCase());
}

export type Seg = { text: string; label?: string; form?: string };

const QUOTE_MAP: Record<string, string> = {
  "‘": "'", "’": "'", "‚": "'", "‛": "'", "′": "'",
  "“": '"', "”": '"', "„": '"', "″": '"',
  "‐": "-", "‑": "-", "‒": "-", "–": "-", "—": "-", "―": "-",
  " ": " ", " ": " ", " ": " ",
};

/** Normalised text plus a map from each normalised char back to the original index. */
function normalize(text: string): { norm: string; map: number[] } {
  let norm = "";
  const map: number[] = [];
  let prevSpace = false;
  for (let i = 0; i < text.length; i++) {
    let ch = QUOTE_MAP[text[i]] ?? text[i];
    if (/\s/.test(ch)) {
      if (prevSpace) continue;
      ch = " ";
      prevSpace = true;
    } else {
      prevSpace = false;
    }
    norm += ch.toLowerCase();
    map.push(i);
  }
  return { norm, map };
}

function normPhrase(text: string): string {
  return normalize(text.trim()).norm.replace(/^[\s,.;:!?]+|[\s,.;:!?]+$/g, "");
}

/**
 * Splits the sentence into labelled phrases and unlabelled gaps.
 * The whole sentence is always preserved: a phrase that can't be located is skipped
 * rather than shown in the wrong place, and overlapping matches are ignored.
 */
export function buildSegments(sentence: string, phrases: SyntaxItem["phrases"]): Seg[] {
  const src = sentence ?? "";
  const { norm, map } = normalize(src);
  const found: { start: number; end: number; label: string; form?: string }[] = [];
  const overlaps = (s: number, e: number) => found.some((f) => s < f.end && e > f.start);
  const locate = (needle: string, from: number) => {
    let idx = norm.indexOf(needle, from);
    while (idx >= 0) {
      const s = map[idx];
      const e = map[idx + needle.length - 1] + 1;
      if (!overlaps(s, e)) return { s, e, nEnd: idx + needle.length };
      idx = norm.indexOf(needle, idx + 1);
    }
    return null;
  };
  let searchFrom = 0;
  for (const p of phrases ?? []) {
    const needle = normPhrase(p.text ?? "");
    if (!needle) continue;
    // Prefer the next occurrence in reading order, then anywhere not already used.
    const hit = locate(needle, searchFrom) ?? locate(needle, 0);
    if (!hit) continue;
    found.push({ start: hit.s, end: hit.e, label: p.label, form: p.form?.trim() || undefined });
    if (hit.nEnd > searchFrom) searchFrom = hit.nEnd;
  }
  found.sort((a, b) => a.start - b.start);
  const segs: Seg[] = [];
  let cur = 0;
  for (const f of found) {
    if (f.start > cur) segs.push({ text: src.slice(cur, f.start) });
    segs.push({ text: src.slice(f.start, f.end), label: f.label, form: f.form });
    cur = f.end;
  }
  if (cur < src.length) segs.push({ text: src.slice(cur) });
  return segs;
}

export type Unit = { lead: string; text: string; trail: string; label?: string; form?: string };

const PUNCT_ONLY = /^[\s,.;:!?'"“”‘’()\[\]\-–—…]*$/;

/**
 * Groups segments into display units for the "label under each phrase" layout.
 * Punctuation-only gaps stick to the neighbouring phrase so a comma never gets its own column.
 * Unlabelled words (if the AI missed any) are kept as their own unlabelled units.
 */
export function buildUnits(sentence: string, phrases: SyntaxItem["phrases"]): Unit[] {
  const segs = buildSegments(sentence, phrases);
  const units: Unit[] = [];
  let pendingLead = "";
  for (const seg of segs) {
    if (seg.label && roleOf(seg.label)) {
      units.push({ lead: pendingLead, text: seg.text.trim(), trail: "", label: seg.label, form: seg.form });
      pendingLead = "";
      continue;
    }
    const raw = seg.text;
    if (PUNCT_ONLY.test(raw)) {
      const t = raw.trim();
      if (!t) continue;
      if (!units.length) {
        pendingLead += t;
      } else {
        // `, "` → comma closes the previous phrase, the quote opens the next one.
        const split = raw.match(/^(.*?)\s+(["'“‘(\[]+)\s*$/);
        if (split) {
          units[units.length - 1].trail += split[1].trim();
          pendingLead += split[2];
        } else {
          units[units.length - 1].trail += t;
        }
      }
      continue;
    }
    // Words not covered by any phrase: show them unlabelled, keeping trailing punctuation attached.
    const m = raw.trim().match(/^(.*?)([,.;:!?"”’)\]…]*)$/);
    units.push({ lead: pendingLead, text: m ? m[1] : raw.trim(), trail: m ? m[2] : "" });
    pendingLead = "";
  }
  if (pendingLead && units.length) units[units.length - 1].trail += pendingLead;
  return units.filter((u) => u.text || u.trail || u.lead);
}

/** Roles that actually appear in the given items, in display order (for the legend). */
export function usedRoles(items: SyntaxItem[]): RoleInfo[] {
  const used = new Set<string>();
  for (const it of items) for (const p of it.phrases ?? []) used.add((p.label ?? "").toUpperCase());
  return ALL_ROLES.filter((r) => used.has(r.label) || ["S", "V", "O", "C", "M"].includes(r.label));
}

/** True when at least one phrase already carries a grammatical form. */
export function hasForms(items: SyntaxItem[]): boolean {
  return items.some((it) => (it.phrases ?? []).some((p) => !!p.form?.trim()));
}
