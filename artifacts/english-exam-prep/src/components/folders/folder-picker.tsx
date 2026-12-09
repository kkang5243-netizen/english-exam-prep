import { useState } from "react";
import { useListWorksheetFolders } from "@workspace/api-client-react";
import { FolderPlus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { FolderNameDialog } from "./folder-name-dialog";

const UNFILED = "__unfiled__";

interface Props {
  id: string;
  value: number | null;
  onChange: (folderId: number | null) => void;
  disabled?: boolean;
  label?: string;
}

export function FolderPicker({ id, value, onChange, disabled, label = "교재 폴더" }: Props) {
  const { data: folders, isLoading } = useListWorksheetFolders();
  const [createOpen, setCreateOpen] = useState(false);
  const sorted = [...(folders ?? [])].sort((a, b) => a.name.localeCompare(b.name, "ko", { numeric: true }));
  const known = value == null || sorted.some((f) => f.id === value);

  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between">
        <Label htmlFor={id}>{label}</Label>
        <Button type="button" variant="ghost" size="sm" className="h-7 px-2 text-primary" disabled={disabled}
          data-testid={`button-inline-create-folder-${id}`} onClick={() => setCreateOpen(true)}>
          <FolderPlus className="mr-1 h-3.5 w-3.5" />새 교재 폴더
        </Button>
      </div>
      <Select value={value == null ? UNFILED : String(value)} disabled={disabled || isLoading}
        onValueChange={(v) => onChange(v === UNFILED ? null : Number(v))}>
        <SelectTrigger id={id} data-testid={`select-folder-${id}`}>
          <SelectValue placeholder={isLoading ? "불러오는 중..." : "폴더 선택"} />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value={UNFILED}>폴더 미지정</SelectItem>
          {!known && value != null && <SelectItem value={String(value)}>알 수 없는 폴더</SelectItem>}
          {sorted.map((f) => <SelectItem key={f.id} value={String(f.id)}>{f.name}</SelectItem>)}
        </SelectContent>
      </Select>
      <FolderNameDialog open={createOpen} onOpenChange={setCreateOpen} onDone={(f) => onChange(f.id)} />
    </div>
  );
}
