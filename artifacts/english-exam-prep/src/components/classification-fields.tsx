import { useState } from "react";
import { ChevronDown, Wand2, Lock } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import {
  GRADES, SEMESTERS, MATERIAL_TYPES, NONE, UNCLASSIFIED, suggestTitle, type ClassificationForm,
} from "@/lib/classification";

interface Props {
  idPrefix: string;
  value: ClassificationForm;
  onChange: (next: ClassificationForm) => void;
  disabled?: boolean;
  onApplySuggestion?: (title: string) => void;
  currentTitle?: string;
}

function Pick<T extends string>({ id, label, options, value, onChange, disabled }: {
  id: string; label: string; options: T[]; value: T | ""; onChange: (v: T | "") => void; disabled?: boolean;
}) {
  return (
    <div className="space-y-1.5">
      <Label htmlFor={id}>{label}</Label>
      <Select value={value || NONE} onValueChange={(v) => onChange(v === NONE ? "" : (v as T))} disabled={disabled}>
        <SelectTrigger id={id} data-testid={`select-${id}`}><SelectValue /></SelectTrigger>
        <SelectContent>
          <SelectItem value={NONE}>{UNCLASSIFIED}</SelectItem>
          {options.map((o) => <SelectItem key={o} value={o}>{o}</SelectItem>)}
        </SelectContent>
      </Select>
    </div>
  );
}

export function ClassificationFields({ idPrefix, value, onChange, disabled, onApplySuggestion, currentTitle }: Props) {
  const hasOptional = !!(value.school || value.unit || value.studentName || value.tags);
  const [expanded, setExpanded] = useState(hasOptional);
  const set = <K extends keyof ClassificationForm>(k: K, v: ClassificationForm[K]) => onChange({ ...value, [k]: v });
  const suggestion = suggestTitle(value);

  return (
    <div className="space-y-4 rounded-lg border border-primary/15 bg-primary/[0.03] p-4">
      <div className="grid gap-3 sm:grid-cols-3">
        <Pick id={`${idPrefix}-grade`} label="학년" options={GRADES} value={value.grade} onChange={(v) => set("grade", v)} disabled={disabled} />
        <Pick id={`${idPrefix}-semester`} label="학기" options={SEMESTERS} value={value.semester} onChange={(v) => set("semester", v)} disabled={disabled} />
        <Pick id={`${idPrefix}-type`} label="자료 유형" options={MATERIAL_TYPES} value={value.materialType} onChange={(v) => set("materialType", v)} disabled={disabled} />
      </div>

      <button type="button" onClick={() => setExpanded((e) => !e)} data-testid={`button-${idPrefix}-toggle-optional`}
        className="flex items-center gap-1.5 text-sm font-medium text-primary hover:underline" aria-expanded={expanded}>
        <ChevronDown className={`h-4 w-4 transition-transform ${expanded ? "rotate-180" : ""}`} />
        학교 · 단원 · 학생 · 태그 (선택)
      </button>

      {expanded && (
        <div className="grid gap-3 sm:grid-cols-2">
          <div className="space-y-1.5">
            <Label htmlFor={`${idPrefix}-school`}>학교</Label>
            <Input id={`${idPrefix}-school`} value={value.school} maxLength={100} disabled={disabled}
              placeholder="예: 서울중학교" onChange={(e) => set("school", e.target.value)} data-testid={`input-${idPrefix}-school`} />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor={`${idPrefix}-unit`}>단원</Label>
            <Input id={`${idPrefix}-unit`} value={value.unit} maxLength={150} disabled={disabled}
              placeholder="예: 2과, 관계대명사" onChange={(e) => set("unit", e.target.value)} data-testid={`input-${idPrefix}-unit`} />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor={`${idPrefix}-student`} className="flex items-center gap-1.5">
              학생명 또는 그룹명 <Lock className="h-3 w-3 text-gray-400" />
            </Label>
            <Input id={`${idPrefix}-student`} value={value.studentName} maxLength={100} disabled={disabled}
              placeholder="예: 학생 이름 또는 화목반 (선택)" onChange={(e) => set("studentName", e.target.value)} data-testid={`input-${idPrefix}-student`} />
            <p className="text-xs text-gray-500">목록 카드·인쇄·제목 추천에 표시되지 않습니다.</p>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor={`${idPrefix}-tags`}>태그</Label>
            <Input id={`${idPrefix}-tags`} value={value.tags} disabled={disabled}
              placeholder="쉼표로 구분 (최대 20개)" onChange={(e) => set("tags", e.target.value)} data-testid={`input-${idPrefix}-tags`} />
          </div>
        </div>
      )}

      {onApplySuggestion && (
        <div className="flex flex-wrap items-center gap-2 border-t border-primary/10 pt-3 text-sm">
          <span className="text-gray-500">추천 제목</span>
          <code className="max-w-full break-all rounded bg-white px-2 py-0.5 font-medium text-gray-800 ring-1 ring-gray-200" data-testid={`text-${idPrefix}-suggestion`}>
            {suggestion || "학년·학기·유형을 선택하세요"}
          </code>
          <Button type="button" size="sm" variant="outline" disabled={disabled || !suggestion || suggestion === currentTitle}
            onClick={() => onApplySuggestion(suggestion)} data-testid={`button-${idPrefix}-apply-suggestion`}>
            <Wand2 className="mr-1.5 h-3.5 w-3.5" />제목에 적용
          </Button>
        </div>
      )}
    </div>
  );
}
