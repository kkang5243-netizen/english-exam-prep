import { useEffect, useState, type FormEvent } from "react";
import { useQueryClient } from "@tanstack/react-query";
import {
  useCreateWorksheetFolder, useRenameWorksheetFolder, getListWorksheetFoldersQueryKey, type WorksheetFolder,
} from "@workspace/api-client-react";
import { Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { useToast } from "@/hooks/use-toast";
import { apiErrorMessage } from "@/lib/folders";

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** When provided, renames this folder; otherwise creates a new one. */
  folder?: WorksheetFolder | null;
  onDone?: (folder: WorksheetFolder) => void;
}

export function FolderNameDialog({ open, onOpenChange, folder, onDone }: Props) {
  const isRename = !!folder;
  const [name, setName] = useState("");
  const [error, setError] = useState<string | null>(null);
  const create = useCreateWorksheetFolder();
  const rename = useRenameWorksheetFolder();
  const qc = useQueryClient();
  const { toast } = useToast();
  const pending = create.isPending || rename.isPending;
  const trimmed = name.trim();

  useEffect(() => { if (open) { setName(folder?.name ?? ""); setError(null); } }, [open, folder]);

  function submit(e: FormEvent) {
    e.preventDefault();
    e.stopPropagation();
    if (pending) return;
    if (!trimmed || trimmed.length > 120) { setError("교재 폴더 이름을 1~120자로 입력해주세요."); return; }
    const handlers = {
      onSuccess: (f: WorksheetFolder) => {
        void qc.invalidateQueries({ queryKey: getListWorksheetFoldersQueryKey() });
        toast({ title: isRename ? "폴더 이름 변경 완료" : "교재 폴더 생성 완료", description: f.name });
        onOpenChange(false);
        onDone?.(f);
      },
      onError: (err: unknown) => setError(apiErrorMessage(err) || "저장하지 못했습니다. 다시 시도해주세요."),
    };
    if (folder) rename.mutate({ id: folder.id, data: { name: trimmed } }, handlers);
    else create.mutate({ data: { name: trimmed } }, handlers);
  }

  return (
    <Dialog open={open} onOpenChange={(n) => { if (!pending) onOpenChange(n); }}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>{isRename ? "교재 폴더 이름 변경" : "새 교재 폴더"}</DialogTitle>
          <DialogDescription>
            {isRename ? "폴더 안 워크시트는 그대로 유지됩니다." : "교재 이름으로 폴더를 만들고 워크시트를 모아두세요. 예: 천재(이) 중2 교과서"}
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={submit} className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="folder-name">교재 폴더 이름</Label>
            <Input id="folder-name" value={name} maxLength={120} autoFocus disabled={pending} data-testid="input-folder-name"
              onChange={(e) => { setName(e.target.value); setError(null); }} placeholder="예: 동아(윤) 중2 교과서" />
          </div>
          {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
          <DialogFooter>
            <Button type="button" variant="outline" disabled={pending} onClick={() => onOpenChange(false)}>취소</Button>
            <Button type="submit" disabled={pending || !trimmed || (isRename && trimmed === folder?.name)} data-testid="button-save-folder">
              {pending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              {pending ? "저장 중..." : isRename ? "이름 변경" : "폴더 만들기"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
