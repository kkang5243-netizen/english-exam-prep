import { useState } from "react";
import { ChevronDown } from "lucide-react";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { ClassificationFields } from "@/components/classification-fields";
import type { ClassificationForm } from "@/lib/classification";

interface Props {
  idPrefix: string;
  value: ClassificationForm;
  onChange: (v: ClassificationForm) => void;
  disabled?: boolean;
  currentTitle: string;
  onApplySuggestion: (t: string) => void;
}

export function OptionalClassification(props: Props) {
  const [open, setOpen] = useState(false);
  return (
    <Collapsible open={open} onOpenChange={setOpen} className="rounded-lg border border-gray-200">
      <CollapsibleTrigger type="button" data-testid={`toggle-extra-info-${props.idPrefix}`}
        className="flex w-full items-center justify-between px-3 py-2.5 text-sm font-medium text-gray-700 hover:bg-gray-50">
        <span>추가 정보 <span className="font-normal text-gray-400">(선택 · 학년, 학교, 단원 등)</span></span>
        <ChevronDown className={`h-4 w-4 transition-transform ${open ? "rotate-180" : ""}`} />
      </CollapsibleTrigger>
      <CollapsibleContent className="border-t px-3 py-3">
        <ClassificationFields {...props} />
      </CollapsibleContent>
    </Collapsible>
  );
}
