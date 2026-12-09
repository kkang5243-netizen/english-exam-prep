import { useMemo, useState } from "react";
import { Link } from "wouter";
import type { WorksheetFolder, WorksheetSummary } from "@workspace/api-client-react";
import { BookMarked, FolderOpen, Inbox, Library, MoreHorizontal, Pencil, Plus, Search, Trash2, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { FolderNameDialog } from "./folder-name-dialog";
import { DeleteFolderDialog } from "./delete-folder-dialog";

interface Props { folders: WorksheetFolder[]; worksheets: WorksheetSummary[] }
type Agg = { count: number; questions: number };

export function FolderOverview({ folders, worksheets }: Props) {
  const [search, setSearch] = useState("");
  const [createOpen, setCreateOpen] = useState(false);
  const [renaming, setRenaming] = useState<WorksheetFolder | null>(null);
  const [deleting, setDeleting] = useState<WorksheetFolder | null>(null);

  const agg = useMemo(() => {
    const m = new Map<number | "unfiled", Agg>();
    const ids = new Set(folders.map((f) => f.id));
    for (const w of worksheets) {
      const k = w.folderId != null && ids.has(w.folderId) ? w.folderId : "unfiled";
      const a = m.get(k) ?? { count: 0, questions: 0 };
      a.count++; a.questions += w.questionCount; m.set(k, a);
    }
    return m;
  }, [folders, worksheets]);

  const q = search.trim().toLocaleLowerCase("ko-KR");
  const visible = folders
    .filter((f) => !q || f.name.toLocaleLowerCase("ko-KR").includes(q))
    .sort((a, b) => a.name.localeCompare(b.name, "ko", { numeric: true }));
  const unfiled = agg.get("unfiled") ?? { count: 0, questions: 0 };
  const totalQ = worksheets.reduce((s, w) => s + w.questionCount, 0);

  return (
    <div>
      <div className="mb-6 flex flex-col gap-3 sm:flex-row sm:items-center">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" />
          <Input type="search" value={search} onChange={(e) => setSearch(e.target.value)} aria-label="교재 폴더 검색"
            placeholder="교재 폴더 이름 검색" className="pl-9 pr-10" data-testid="input-folder-search" />
          {search && (
            <button type="button" aria-label="검색어 지우기" onClick={() => setSearch("")}
              className="absolute right-2 top-1/2 -translate-y-1/2 rounded p-1 text-gray-400 hover:bg-gray-100"><X className="h-4 w-4" /></button>
          )}
        </div>
        <Button onClick={() => setCreateOpen(true)} data-testid="button-create-folder"><Plus className="mr-2 h-4 w-4" />교재 폴더 만들기</Button>
      </div>

      <h2 className="mb-3 text-sm font-semibold uppercase tracking-wide text-gray-500">교재 폴더 {folders.length}개</h2>
      {visible.length > 0 ? (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {visible.map((f) => {
            const a = agg.get(f.id) ?? { count: 0, questions: 0 };
            return (
              <div key={f.id} className="group relative rounded-xl border border-gray-200 bg-white shadow-sm transition-all hover:-translate-y-0.5 hover:border-primary/40 hover:shadow-md" data-testid={`card-folder-${f.id}`}>
                <Link href={`/worksheets?folder=${f.id}`} className="flex items-start gap-4 p-5 pr-12 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring rounded-xl" data-testid={`link-folder-${f.id}`}>
                  <div className="relative flex h-14 w-11 shrink-0 items-center justify-center rounded-r-md rounded-l-sm bg-primary text-primary-foreground shadow-sm">
                    <span className="absolute inset-y-0 left-1 w-px bg-primary-foreground/30" />
                    <BookMarked className="h-5 w-5" />
                  </div>
                  <div className="min-w-0">
                    <p className="line-clamp-2 break-keep font-semibold leading-snug text-gray-900 group-hover:text-primary">{f.name}</p>
                    <p className="mt-1.5 text-sm text-gray-500" data-testid={`text-folder-count-${f.id}`}>워크시트 {a.count}개 · {a.questions}문항</p>
                  </div>
                </Link>
                <DropdownMenu>
                  <DropdownMenuTrigger asChild>
                    <Button variant="ghost" size="icon" className="absolute right-2 top-2 h-8 w-8" aria-label={`${f.name} 폴더 메뉴`} data-testid={`button-folder-menu-${f.id}`}>
                      <MoreHorizontal className="h-4 w-4" />
                    </Button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="end">
                    <DropdownMenuItem onSelect={() => setRenaming(f)}><Pencil className="mr-2 h-4 w-4" />이름 변경</DropdownMenuItem>
                    <DropdownMenuItem onSelect={() => setDeleting(f)} className="text-destructive focus:text-destructive"><Trash2 className="mr-2 h-4 w-4" />폴더 삭제</DropdownMenuItem>
                  </DropdownMenuContent>
                </DropdownMenu>
              </div>
            );
          })}
        </div>
      ) : (
        <div className="rounded-xl border border-dashed border-gray-300 bg-white px-6 py-12 text-center">
          <FolderOpen className="mx-auto mb-3 h-10 w-10 text-primary/40" />
          <p className="font-medium text-gray-900">{q ? "일치하는 교재 폴더가 없습니다" : "아직 교재 폴더가 없습니다"}</p>
          <p className="mt-1 text-sm text-gray-500">{q ? "다른 이름으로 검색해보세요." : "사용하는 교재마다 폴더를 만들고 워크시트를 모아두세요."}</p>
          {!q && <Button variant="outline" className="mt-4" onClick={() => setCreateOpen(true)}><Plus className="mr-2 h-4 w-4" />첫 교재 폴더 만들기</Button>}
        </div>
      )}

      <h2 className="mb-3 mt-10 text-sm font-semibold uppercase tracking-wide text-gray-500">자료 찾기 · 정리</h2>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <Link href="/worksheets?folder=unfiled" data-testid="link-folder-unfiled"
          className={`flex items-center gap-4 rounded-xl border p-5 transition-colors hover:border-primary/40 ${unfiled.count > 0 ? "border-amber-200 bg-amber-50/60" : "border-gray-200 bg-white"}`}>
          <Inbox className={`h-8 w-8 shrink-0 ${unfiled.count > 0 ? "text-amber-600" : "text-gray-400"}`} />
          <div>
            <p className="font-semibold text-gray-900">폴더 미지정</p>
            <p className="text-sm text-gray-500" data-testid="text-unfiled-count">
              워크시트 {unfiled.count}개{unfiled.count > 0 ? " · 선택해서 교재 폴더로 한 번에 옮길 수 있습니다" : ""}
            </p>
          </div>
        </Link>
        <Link href="/worksheets?folder=all" data-testid="link-folder-all"
          className="flex items-center gap-4 rounded-xl border border-gray-200 bg-white p-5 transition-colors hover:border-primary/40">
          <Library className="h-8 w-8 shrink-0 text-primary/70" />
          <div>
            <p className="font-semibold text-gray-900">전체 자료</p>
            <p className="text-sm text-gray-500">워크시트 {worksheets.length}개 · {totalQ}문항</p>
          </div>
        </Link>
      </div>

      <FolderNameDialog open={createOpen} onOpenChange={setCreateOpen} />
      <FolderNameDialog open={renaming !== null} onOpenChange={(o) => { if (!o) setRenaming(null); }} folder={renaming} />
      <DeleteFolderDialog folder={deleting} count={deleting ? agg.get(deleting.id)?.count ?? 0 : 0} onClose={() => setDeleting(null)} />
    </div>
  );
}
