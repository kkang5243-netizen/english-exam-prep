import { useMemo, useState } from "react";
import { Link } from "wouter";
import { useQueryClient } from "@tanstack/react-query";
import {
  useDeleteWorksheet, getListWorksheetsQueryKey, getGetWorksheetQueryKey, type WorksheetFolder, type WorksheetSummary,
} from "@workspace/api-client-react";
import { format } from "date-fns";
import {
  ArrowRight, BookMarked, Calendar, Sparkles, ChevronRight, FileText, FolderInput, Inbox, Library, Loader2, Pencil, Plus, Search, Trash2, X,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Checkbox } from "@/components/ui/checkbox";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription,
  AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { useToast } from "@/hooks/use-toast";
import { RenameWorksheet } from "@/components/rename-worksheet";
import { apiErrorMessage, refreshLibrary } from "@/lib/folders";
import { MoveWorksheetsDialog } from "./move-worksheets-dialog";
import { FolderNameDialog } from "./folder-name-dialog";
import { DeleteFolderDialog } from "./delete-folder-dialog";
import { BulkVocabDialog } from "./bulk-vocab-dialog";

type SortKey = "newest" | "oldest" | "title" | "questions";
const SORT_LABELS: Record<SortKey, string> = { newest: "최신순", oldest: "오래된순", title: "제목순", questions: "문항 수순" };

interface Props {
  view: { kind: "folder"; folder: WorksheetFolder } | { kind: "unfiled" } | { kind: "all" };
  worksheets: WorksheetSummary[];
  folders: WorksheetFolder[];
  onLeave: () => void;
}

export function FolderContents({ view, worksheets, folders, onLeave }: Props) {
  const [search, setSearch] = useState("");
  const [sort, setSort] = useState<SortKey>("newest");
  const [selected, setSelected] = useState<Set<number>>(new Set());
  const [moveOpen, setMoveOpen] = useState(false);
  const [renameOpen, setRenameOpen] = useState(false);
  const [deleteFolderOpen, setDeleteFolderOpen] = useState(false);
  const [bulkOpen, setBulkOpen] = useState(false);
  const [toDelete, setToDelete] = useState<WorksheetSummary | null>(null);
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const del = useDeleteWorksheet();
  const qc = useQueryClient();
  const { toast } = useToast();

  const folderNames = useMemo(() => new Map(folders.map((f) => [f.id, f.name])), [folders]);
  const title = view.kind === "folder" ? view.folder.name : view.kind === "unfiled" ? "폴더 미지정" : "전체 자료";
  const currentFolderId = view.kind === "folder" ? view.folder.id : null;

  const items = useMemo(() => worksheets.filter((w) => {
    if (view.kind === "all") return true;
    const fid = w.folderId != null && folderNames.has(w.folderId) ? w.folderId : null;
    return view.kind === "unfiled" ? fid === null : fid === view.folder.id;
  }), [worksheets, view, folderNames]);

  const visible = useMemo(() => {
    const q = search.trim().toLocaleLowerCase("ko-KR");
    const list = items.filter((w) => {
      if (!q) return true;
      const c = w.classification;
      return [w.title, c?.school, c?.unit, c?.studentName, c?.grade, c?.semester, c?.materialType, ...(c?.tags ?? [])]
        .filter(Boolean).join(" ").toLocaleLowerCase("ko-KR").includes(q);
    });
    return [...list].sort((a, b) => {
      switch (sort) {
        case "oldest": return new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime();
        case "title": return a.title.localeCompare(b.title, "ko", { numeric: true });
        case "questions": return b.questionCount - a.questionCount;
        default: return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
      }
    });
  }, [items, search, sort]);

  const selectedIds = [...selected].filter((id) => items.some((w) => w.id === id));
  const allVisibleSelected = visible.length > 0 && visible.every((w) => selected.has(w.id));
  const toggle = (id: number) => setSelected((s) => { const n = new Set(s); if (n.has(id)) n.delete(id); else n.add(id); return n; });
  const toggleAll = () => setSelected((s) => {
    const n = new Set(s);
    if (allVisibleSelected) visible.forEach((w) => n.delete(w.id)); else visible.forEach((w) => n.add(w.id));
    return n;
  });

  function handleDelete(id: number) {
    if (del.isPending) return;
    setDeleteError(null);
    del.mutate({ id }, {
      onSuccess: async () => {
        await qc.cancelQueries({ queryKey: getListWorksheetsQueryKey() });
        qc.setQueryData<WorksheetSummary[]>(getListWorksheetsQueryKey(), (cur) => cur?.filter((w) => w.id !== id));
        qc.removeQueries({ queryKey: getGetWorksheetQueryKey(id), exact: true });
        setSelected((s) => { const n = new Set(s); n.delete(id); return n; });
        setToDelete(null);
        toast({ title: "삭제 완료", description: "워크시트가 삭제되었습니다." });
        await refreshLibrary(qc);
      },
      onError: (err) => {
        const m = apiErrorMessage(err) || "워크시트를 삭제하지 못했습니다. 잠시 후 다시 시도해주세요.";
        setDeleteError(m);
        toast({ title: "삭제 실패", description: m, variant: "destructive" });
      },
    });
  }

  const HeadIcon = view.kind === "folder" ? BookMarked : view.kind === "unfiled" ? Inbox : Library;

  return (
    <div>
      <nav aria-label="breadcrumb" className="mb-4 flex items-center gap-1.5 text-sm text-gray-500">
        <Link href="/worksheets" className="hover:text-primary" data-testid="link-breadcrumb-root">교재 폴더</Link>
        <ChevronRight className="h-3.5 w-3.5" />
        <span className="truncate font-medium text-gray-900">{title}</span>
      </nav>

      <div className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div className="flex items-center gap-4">
          <div className="flex h-14 w-12 shrink-0 items-center justify-center rounded-r-md rounded-l-sm bg-primary text-primary-foreground shadow-sm">
            <HeadIcon className="h-6 w-6" />
          </div>
          <div className="min-w-0">
            <h1 className="break-keep text-2xl font-bold tracking-tight text-gray-900 sm:text-3xl" data-testid="text-folder-title">{title}</h1>
            <p className="mt-1 text-sm text-gray-500">워크시트 {items.length}개 · {items.reduce((s, w) => s + w.questionCount, 0)}문항</p>
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
          {view.kind === "folder" && (
            <>
              <Button variant="outline" size="sm" onClick={() => setRenameOpen(true)} data-testid="button-rename-folder"><Pencil className="mr-1.5 h-4 w-4" />폴더 이름 변경</Button>
              <Button variant="outline" size="sm" onClick={() => setDeleteFolderOpen(true)} data-testid="button-delete-folder"
                className="text-destructive hover:bg-destructive/10 hover:text-destructive"><Trash2 className="mr-1.5 h-4 w-4" />폴더 삭제</Button>
            </>
          )}
          {items.length > 0 && (
            <Button variant="outline" size="sm" onClick={() => setBulkOpen(true)} data-testid="button-bulk-vocab"
              className="border-emerald-300 text-emerald-800 hover:bg-emerald-50">
              <Sparkles className="mr-1.5 h-4 w-4" />{selectedIds.length > 0 ? `선택한 ${selectedIds.length}개` : "전체"} 단어장·시험지 채우기
            </Button>
          )}
          <Button size="sm" asChild><Link href="/" data-testid="link-new-worksheet"><Plus className="mr-1.5 h-4 w-4" />새 워크시트</Link></Button>
        </div>
      </div>

      {items.length > 0 && (
        <div className="mb-4 flex flex-col gap-3 md:flex-row md:items-center">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" />
            <Input type="search" value={search} onChange={(e) => setSearch(e.target.value)} aria-label="워크시트 검색" data-testid="input-search"
              placeholder="이 폴더에서 제목, 학교, 단원으로 검색" className="pl-9 pr-10" />
            {search && <button type="button" aria-label="검색어 지우기" onClick={() => setSearch("")}
              className="absolute right-2 top-1/2 -translate-y-1/2 rounded p-1 text-gray-400 hover:bg-gray-100"><X className="h-4 w-4" /></button>}
          </div>
          <Select value={sort} onValueChange={(v) => setSort(v as SortKey)}>
            <SelectTrigger className="md:w-40" aria-label="정렬" data-testid="select-sort"><SelectValue /></SelectTrigger>
            <SelectContent>{(Object.keys(SORT_LABELS) as SortKey[]).map((k) => <SelectItem key={k} value={k}>{SORT_LABELS[k]}</SelectItem>)}</SelectContent>
          </Select>
        </div>
      )}

      {visible.length > 0 && (
        <div className="sticky top-16 z-10 mb-4 flex flex-wrap items-center gap-3 rounded-lg border border-primary/15 bg-primary/5 px-3 py-2 backdrop-blur">
          <label className="flex cursor-pointer items-center gap-2 text-sm font-medium text-gray-700">
            <Checkbox checked={allVisibleSelected} onCheckedChange={toggleAll} data-testid="checkbox-select-all" />
            보이는 항목 모두 선택
          </label>
          <span className="text-sm text-gray-500" data-testid="text-selected-count">{selectedIds.length}개 선택됨</span>
          <div className="ml-auto flex gap-2">
            {selectedIds.length > 0 && <Button variant="ghost" size="sm" onClick={() => setSelected(new Set())}>선택 해제</Button>}
            <Button size="sm" disabled={selectedIds.length === 0} onClick={() => setMoveOpen(true)} data-testid="button-move-selected">
              <FolderInput className="mr-1.5 h-4 w-4" />선택 항목 폴더 이동
            </Button>
          </div>
        </div>
      )}

      {visible.length > 0 ? (
        <ul className="grid grid-cols-1 gap-3 md:grid-cols-2">
          {visible.map((w) => {
            const checked = selected.has(w.id);
            const folderName = w.folderId != null ? folderNames.get(w.folderId) : undefined;
            return (
              <li key={w.id} data-testid={`card-worksheet-${w.id}`}
                className={`flex gap-3 rounded-xl border bg-white p-4 shadow-sm transition-colors ${checked ? "border-primary/50 ring-1 ring-primary/30" : "border-gray-200 hover:border-primary/30"}`}>
                <Checkbox checked={checked} onCheckedChange={() => toggle(w.id)} className="mt-1" aria-label={`${w.title} 선택`} data-testid={`checkbox-worksheet-${w.id}`} />
                <div className="min-w-0 flex-1">
                  <Link href={`/worksheets/${w.id}`} title={w.title} data-testid={`link-title-${w.id}`}
                    className="line-clamp-2 break-keep font-semibold leading-snug text-gray-900 hover:text-primary">{w.title}</Link>
                  <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-gray-500">
                    <span className="flex items-center gap-1.5"><Calendar className="h-3.5 w-3.5" />{format(new Date(w.createdAt), "yyyy.MM.dd")}</span>
                    <span className="flex items-center gap-1.5"><FileText className="h-3.5 w-3.5" />{w.questionCount}문항</span>
                    {view.kind === "all" && <span className="flex items-center gap-1.5"><BookMarked className="h-3.5 w-3.5" />{folderName ?? "폴더 미지정"}</span>}
                  </div>
                  <div className="mt-3 flex flex-wrap items-center gap-2">
                    <Button size="sm" variant="ghost" asChild className="h-8 px-2 text-primary">
                      <Link href={`/worksheets/${w.id}`} data-testid={`link-open-${w.id}`}>열기 <ArrowRight className="ml-1 h-3.5 w-3.5" /></Link>
                    </Button>
                    <RenameWorksheet id={w.id} title={w.title} classification={w.classification ?? null} folderId={w.folderId ?? null} />
                    <Button type="button" variant="outline" size="sm" aria-label={`${w.title} 워크시트 삭제`} data-testid={`button-delete-${w.id}`}
                      disabled={del.isPending} onClick={() => { setDeleteError(null); setToDelete(w); }}
                      className="text-destructive hover:bg-destructive/10 hover:text-destructive"><Trash2 className="mr-1.5 h-4 w-4" />삭제</Button>
                  </div>
                </div>
              </li>
            );
          })}
        </ul>
      ) : items.length > 0 ? (
        <div className="rounded-xl border border-dashed border-gray-300 bg-white py-14 text-center">
          <Search className="mx-auto mb-3 h-9 w-9 text-gray-300" />
          <p className="font-medium text-gray-900" data-testid="text-no-results">검색 결과가 없습니다</p>
          <Button variant="outline" className="mt-4" onClick={() => setSearch("")}>검색어 지우기</Button>
        </div>
      ) : (
        <div className="rounded-xl border border-dashed border-gray-300 bg-white px-6 py-14 text-center">
          <BookMarked className="mx-auto mb-3 h-10 w-10 text-primary/40" />
          <p className="font-medium text-gray-900">{view.kind === "unfiled" ? "폴더 미지정 워크시트가 없습니다" : "이 폴더는 비어 있습니다"}</p>
          <p className="mx-auto mt-1 max-w-md text-sm text-gray-500">
            {view.kind === "unfiled" ? "모든 워크시트가 교재 폴더에 정리되어 있습니다."
              : "새 워크시트를 저장할 때 이 폴더를 선택하거나, 폴더 미지정 또는 다른 폴더에서 워크시트를 선택해 이곳으로 옮겨보세요."}
          </p>
          <div className="mt-5 flex flex-wrap justify-center gap-2">
            <Button asChild><Link href="/"><Plus className="mr-1.5 h-4 w-4" />새 워크시트 만들기</Link></Button>
            {view.kind !== "unfiled" && <Button variant="outline" asChild><Link href="/worksheets?folder=unfiled"><Inbox className="mr-1.5 h-4 w-4" />폴더 미지정 보기</Link></Button>}
          </div>
        </div>
      )}

      <BulkVocabDialog open={bulkOpen} onOpenChange={setBulkOpen}
        worksheets={selectedIds.length > 0 ? items.filter((w) => selected.has(w.id)) : [...items].sort((a, b) => a.title.localeCompare(b.title, "ko", { numeric: true }))}
        scopeLabel={selectedIds.length > 0 ? "선택한 항목" : `'${title}'`} />
      <MoveWorksheetsDialog open={moveOpen} onOpenChange={setMoveOpen} worksheetIds={selectedIds}
        defaultFolderId={currentFolderId} onMoved={() => setSelected(new Set())} />
      {view.kind === "folder" && (
        <>
          <FolderNameDialog open={renameOpen} onOpenChange={setRenameOpen} folder={view.folder} />
          <DeleteFolderDialog folder={deleteFolderOpen ? view.folder : null} count={items.length}
            onClose={() => setDeleteFolderOpen(false)} onDeleted={onLeave} />
        </>
      )}

      <AlertDialog open={toDelete !== null} onOpenChange={(o) => { if (!o && !del.isPending) { setToDelete(null); setDeleteError(null); } }}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>워크시트 삭제</AlertDialogTitle>
            <AlertDialogDescription>"{toDelete?.title}" 워크시트를 삭제하시겠습니까? 이 작업은 되돌릴 수 없습니다.</AlertDialogDescription>
          </AlertDialogHeader>
          {deleteError && <p role="alert" className="text-sm text-destructive">{deleteError}</p>}
          <AlertDialogFooter>
            <AlertDialogCancel disabled={del.isPending}>취소</AlertDialogCancel>
            <AlertDialogAction data-testid="button-confirm-delete" disabled={del.isPending || !toDelete}
              onClick={(e) => { e.preventDefault(); if (toDelete) handleDelete(toDelete.id); }}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90">
              {del.isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              {del.isPending ? "삭제 중..." : "삭제"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
