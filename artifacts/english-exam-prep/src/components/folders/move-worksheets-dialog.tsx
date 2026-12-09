import { useEffect, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { useMoveWorksheetsToFolder } from "@workspace/api-client-react";
import { Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { useToast } from "@/hooks/use-toast";
import { apiErrorMessage, refreshLibrary } from "@/lib/folders";
import { FolderPicker } from "./folder-picker";

interface Props {
  open: boolean;
  onOpenChange: (o: boolean) => void;
  worksheetIds: number[];
  defaultFolderId: number | null;
  onMoved: () => void;
}

export function MoveWorksheetsDialog({ open, onOpenChange, worksheetIds, defaultFolderId, onMoved }: Props) {
  const [target, setTarget] = useState<number | null>(defaultFolderId);
  const [error, setError] = useState<string | null>(null);
  const move = useMoveWorksheetsToFolder();
  const qc = useQueryClient();
  const { toast } = useToast();

  useEffect(() => { if (open) { setTarget(defaultFolderId); setError(null); } }, [open, defaultFolderId]);

  function submit() {
    if (move.isPending || worksheetIds.length === 0) return;
    setError(null);
    const ids = [...worksheetIds];
    move.mutate({ data: { worksheetIds: ids, folderId: target } }, {
      onSuccess: async (res) => {
        toast({ title: "이동 완료", description: `워크시트 ${res.movedCount}개를 옮겼습니다.` });
        onOpenChange(false);
        onMoved();
        await refreshLibrary(qc, ids);
      },
      onError: (err) => setError(apiErrorMessage(err) || "옮기지 못했습니다. 선택은 유지됩니다. 다시 시도해주세요."),
    });
  }

  return (
    <Dialog open={open} onOpenChange={(o) => { if (!move.isPending) onOpenChange(o); }}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>워크시트 {worksheetIds.length}개 이동</DialogTitle>
          <DialogDescription>옮길 교재 폴더를 고르세요. 내용과 추가 정보는 그대로 유지됩니다.</DialogDescription>
        </DialogHeader>
        <FolderPicker id="move-target" label="이동할 교재 폴더" value={target} onChange={setTarget} disabled={move.isPending} />
        {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
        <DialogFooter>
          <Button variant="outline" disabled={move.isPending} onClick={() => onOpenChange(false)}>취소</Button>
          <Button onClick={submit} disabled={move.isPending} data-testid="button-confirm-move">
            {move.isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
            {move.isPending ? "옮기는 중..." : "여기로 옮기기"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
