import { useState, type FormEvent } from "react";
import { useQueryClient } from "@tanstack/react-query";
import {
  useRenameWorksheet, getGetWorksheetQueryKey, getListWorksheetsQueryKey,
  type Worksheet, type WorksheetSummary, type WorksheetClassification,
} from "@workspace/api-client-react";
import { Pencil, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle,
} from "@/components/ui/dialog";
import { useToast } from "@/hooks/use-toast";
import { OptionalClassification } from "@/components/folders/optional-classification";
import { FolderPicker } from "@/components/folders/folder-picker";
import { refreshLibrary } from "@/lib/folders";
import { toForm, fromForm, validateForm, type ClassificationForm } from "@/lib/classification";

interface Props {
  id: number;
  title: string;
  /** Pass (even null) to enable classification editing. Omit for title-only rename. */
  classification?: WorksheetClassification | null;
  /** Pass (even null) to enable folder editing. */
  folderId?: number | null;
}

export function RenameWorksheet({ id, title, classification, folderId }: Props) {
  const withClass = classification !== undefined;
  const withFolder = folderId !== undefined;
  const [folder, setFolder] = useState<number | null>(folderId ?? null);
  const [open, setOpen] = useState(false);
  const [name, setName] = useState(title);
  const [cls, setCls] = useState<ClassificationForm>(() => toForm(classification));
  const [error, setError] = useState<string | null>(null);
  const rename = useRenameWorksheet();
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const trimmed = name.trim();

  function reset() { setFolder(folderId ?? null); setName(title); setCls(toForm(classification)); setError(null); }

  function submit(event: FormEvent) {
    event.preventDefault();
    if (rename.isPending) return;
    if (!trimmed || trimmed.length > 200) { setError("워크시트 이름을 1~200자로 입력해주세요."); return; }
    if (withClass) { const v = validateForm(cls); if (v) { setError(v); return; } }
    setError(null);
    const data = {
      title: trimmed,
      ...(withClass ? { classification: fromForm(cls) } : {}),
      ...(withFolder ? { folderId: folder } : {}),
    };
    rename.mutate({ id, data }, {
      onSuccess: async (updated) => {
        await Promise.all([
          queryClient.cancelQueries({ queryKey: getGetWorksheetQueryKey(id) }),
          queryClient.cancelQueries({ queryKey: getListWorksheetsQueryKey() }),
        ]);
        const patch = { title: updated.title, classification: updated.classification ?? null, folderId: updated.folderId ?? null };
        queryClient.setQueryData<Worksheet>(getGetWorksheetQueryKey(id),
          (current) => current ? { ...current, ...patch } : updated);
        queryClient.setQueryData<WorksheetSummary[]>(getListWorksheetsQueryKey(),
          (current) => current?.map((item) => item.id === id ? { ...item, ...patch } : item));
        setOpen(false);
        toast({ title: "수정 완료", description: "워크시트 정보가 저장되었습니다." });
        void refreshLibrary(queryClient, [id]);
      },
      onError: (err) => {
        const message = typeof err === "object" && err !== null && "data" in err
          ? (err as { data?: { error?: string } }).data?.error : undefined;
        setError(message || "저장하지 못했습니다. 입력 내용은 유지됩니다. 다시 시도해주세요.");
      },
    });
  }

  return (
    <Dialog open={open} onOpenChange={(next) => {
      if (rename.isPending) return;
      if (next) reset();
      setOpen(next);
    }}>
      <Button variant="outline" size="sm" aria-label={`${title} 이름/폴더 수정`} data-testid={`button-edit-worksheet-${id}`}
        onPointerDown={(e) => e.stopPropagation()}
        onClick={(e) => { e.preventDefault(); e.stopPropagation(); reset(); setOpen(true); }}>
        <Pencil className="mr-1.5 h-4 w-4" />{withFolder ? "이름/폴더 수정" : withClass ? "이름/분류 수정" : "이름 변경"}
      </Button>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-xl">
        <DialogHeader>
          <DialogTitle>{withFolder ? "이름/폴더 수정" : withClass ? "이름/분류 수정" : "워크시트 이름 변경"}</DialogTitle>
          <DialogDescription>정보만 변경되며 지문과 학습 자료는 그대로 유지됩니다.</DialogDescription>
        </DialogHeader>
        <form onSubmit={submit} className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor={`worksheet-name-${id}`}>워크시트 이름</Label>
            <Input id={`worksheet-name-${id}`} value={name} data-testid={`input-worksheet-name-${id}`}
              onChange={(event) => { setName(event.target.value); setError(null); }}
              maxLength={200} disabled={rename.isPending} autoFocus
              aria-invalid={!!error} aria-describedby={error ? `rename-error-${id}` : undefined} />
          </div>
          {withFolder && (
            <FolderPicker id={`edit-folder-${id}`} value={folder} disabled={rename.isPending}
              onChange={(f) => { setFolder(f); setError(null); }} />
          )}
          {withClass && (
            <OptionalClassification idPrefix={`edit-${id}`} value={cls} disabled={rename.isPending}
              onChange={(n) => { setCls(n); setError(null); }}
              currentTitle={trimmed} onApplySuggestion={(t) => setName(t)} />
          )}
          {error && <p id={`rename-error-${id}`} role="alert" className="text-sm text-destructive">{error}</p>}
          <DialogFooter>
            <Button type="button" variant="outline" disabled={rename.isPending} onClick={() => setOpen(false)}>취소</Button>
            <Button type="submit" data-testid={`button-save-worksheet-${id}`}
              disabled={rename.isPending || !trimmed || trimmed.length > 200 || (!withClass && !withFolder && trimmed === title)}>
              {rename.isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              {rename.isPending ? "저장 중..." : "저장"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
