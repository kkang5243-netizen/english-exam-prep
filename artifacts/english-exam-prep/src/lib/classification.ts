import type { WorksheetClassification } from "@workspace/api-client-react";

export type Grade = "중1" | "중2" | "중3";
export type Semester = "1학기" | "2학기" | "기타";
export type MaterialType = "내신 대비" | "수행평가" | "어휘" | "문법" | "독해" | "본문 분석" | "모의고사" | "기타";

export const GRADES: Grade[] = ["중1", "중2", "중3"];
export const SEMESTERS: Semester[] = ["1학기", "2학기", "기타"];
export const MATERIAL_TYPES: MaterialType[] = ["내신 대비", "수행평가", "어휘", "문법", "독해", "본문 분석", "모의고사", "기타"];
export const UNCLASSIFIED = "미분류";
export const NONE = "__none__";

export interface ClassificationForm {
  grade: Grade | "";
  semester: Semester | "";
  materialType: MaterialType | "";
  school: string;
  unit: string;
  studentName: string;
  tags: string;
}

export const EMPTY_FORM: ClassificationForm = {
  grade: "", semester: "", materialType: "", school: "", unit: "", studentName: "", tags: "",
};

export function toForm(c: WorksheetClassification | null | undefined): ClassificationForm {
  if (!c) return { ...EMPTY_FORM };
  return {
    grade: c.grade ?? "",
    semester: c.semester ?? "",
    materialType: c.materialType ?? "",
    school: c.school ?? "",
    unit: c.unit ?? "",
    studentName: c.studentName ?? "",
    tags: (c.tags ?? []).join(", "),
  };
}

export function parseTags(raw: string): string[] {
  const seen = new Set<string>();
  for (const t of raw.split(/[,\n]/)) {
    const v = t.trim().slice(0, 50);
    if (v) seen.add(v);
  }
  return Array.from(seen).slice(0, 20);
}

/** Returns null when nothing is filled so old/unclassified records stay null. */
export function fromForm(f: ClassificationForm): WorksheetClassification {
  const tags = parseTags(f.tags);
  const out = {
    grade: f.grade || null,
    semester: f.semester || null,
    materialType: f.materialType || null,
    school: f.school.trim().slice(0, 100) || null,
    unit: f.unit.trim().slice(0, 150) || null,
    studentName: f.studentName.trim().slice(0, 100) || null,
    tags,
  };
  const empty = !out.grade && !out.semester && !out.materialType && !out.school && !out.unit && !out.studentName && tags.length === 0;
  return empty ? null : out;
}

export function validateForm(f: ClassificationForm): string | null {
  if (f.school.trim().length > 100) return "학교명은 100자 이내로 입력해주세요.";
  if (f.unit.trim().length > 150) return "단원은 150자 이내로 입력해주세요.";
  if (f.studentName.trim().length > 100) return "학생 이름은 100자 이내로 입력해주세요.";
  const raw = f.tags.split(/[,\n]/).map((t) => t.trim()).filter(Boolean);
  if (raw.some((t) => t.length > 50)) return "태그는 각각 50자 이내로 입력해주세요.";
  if (new Set(raw).size > 20) return "태그는 최대 20개까지 입력할 수 있습니다.";
  return null;
}

/** Title suggestion. Never includes studentName. */
export function suggestTitle(f: ClassificationForm): string {
  const type = f.materialType.replace(/\s+/g, "");
  const subject = f.materialType === "내신 대비" ? [f.unit.trim(), type] : [type, f.unit.trim()];
  const parts = [f.grade, f.semester, ...subject]
    .map((p) => p.replace(/\s+/g, ""))
    .filter(Boolean);
  return parts.join("_").slice(0, 200);
}

export function label(v: string | null | undefined): string {
  return v && v.trim() ? v : UNCLASSIFIED;
}
