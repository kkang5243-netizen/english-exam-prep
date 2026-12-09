import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { useDeleteWorksheetFolder, type WorksheetFolder } from "@workspace/api-client-react";
import { Loader2 } from "lucide-react";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription,
  AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { useToast } from "@/hooks/use-toast";
import { apiErrorMessage, apiStatus, refreshLibrary } from "@/lib/folders";

interface Props {
  folder: WorksheetFolder | null;
  count: number;
  onClose: () => void;
  onDeleted?: () => void;
}

export function DeleteFolderDialog({ folder, count, onClose, onDeleted }: Props) {
  const del = useDeleteWorksheetFolder();
  const qc = useQueryClient();
  const { toast } = useToast();
  const [error, setError] = useState<string | null>(null);
  const blocked = count > 0;

  function confirm() {
    if (!folder || blocked || del.isPending) return;
    setError(null);
    del.mutate({ id: folder.id }, {
      onSuccess: async () => {
        toast({ title: "폴더 삭제 완료", description: `"${folder.name}" 폴더를 삭제했습니다.` });
        onClose();
        onDeleted?.();
        await refreshLibrary(qc);
      },
      onError: (err) => {
        setError(apiStatus(err) === 409
          ? "폴더에 워크시트가 남아 있어 삭제할 수 없습니다. 먼저 다른 폴더나 폴더 미지정으로 옮겨주세요."
          : apiErrorMessage(err) || "삭제하지 못했습니다. 다시 시도해주세요.");
        void refreshLibrary(qc);
      },
    });
  }

  return (
    <AlertDialog open={folder !== null} onOpenChange={(o) => { if (!o && !del.isPending) { setError(null); onClose(); } }}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>{blocked ? "폴더를 삭제할 수 없습니다" : "교재 폴더 삭제"}</AlertDialogTitle>
          <AlertDialogDescription>
            {blocked
              ? `"${folder?.name}" 폴더에 워크시트 ${count}개가 있습니다. 비어 있는 폴더만 삭제할 수 있습니다. 폴더를 열어 워크시트를 선택한 뒤 다른 폴더나 폴더 미지정으로 옮겨주세요.`
              : `빈 폴더 "${folder?.name}"을(를) 삭제합니다. 워크시트는 삭제되지 않습니다.`}
          </AlertDialogDescription>
        </AlertDialogHeader>
        {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
        <AlertDialogFooter>
          <AlertDialogCancel disabled={del.isPending}>{blocked ? "확인" : "취소"}</AlertDialogCancel>
          {!blocked && (
            <AlertDialogAction data-testid="button-confirm-delete-folder" disabled={del.isPending}
              onClick={(e) => { e.preventDefault(); confirm(); }}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90">
              {del.isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              {del.isPending ? "삭제 중..." : "폴더 삭제"}
            </AlertDialogAction>
          )}
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
