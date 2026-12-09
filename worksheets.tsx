import { Link, useLocation, useSearch } from "wouter";
import { useListWorksheets, useListWorksheetFolders, useGetWorksheetStats } from "@workspace/api-client-react";
import { BookOpen, FolderX, ListChecks } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { FolderOverview } from "@/components/folders/folder-overview";
import { FolderContents } from "@/components/folders/folder-contents";

export function Worksheets() {
  const search = useSearch();
  const [, setLocation] = useLocation();
  const folderParam = new URLSearchParams(search).get("folder");
  const list = useListWorksheets();
  const foldersQ = useListWorksheetFolders();
  const { data: stats } = useGetWorksheetStats();

  if (list.isLoading || foldersQ.isLoading) {
    return (
      <div className="container mx-auto max-w-6xl px-4 py-8">
        <Skeleton className="mb-3 h-9 w-48" /><Skeleton className="mb-8 h-5 w-72" />
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">{Array.from({ length: 6 }).map((_, i) => <Skeleton key={i} className="h-24" />)}</div>
      </div>
    );
  }
  if (list.isError || foldersQ.isError) {
    return (
      <div className="container mx-auto max-w-6xl px-4 py-16 text-center">
        <h2 className="text-xl font-bold text-gray-900">라이브러리를 불러오지 못했습니다</h2>
        <Button className="mt-5" variant="outline" onClick={() => { void list.refetch(); void foldersQ.refetch(); }}>다시 시도</Button>
      </div>
    );
  }

  const worksheets = list.data ?? [];
  const folders = foldersQ.data ?? [];
  const leave = () => setLocation("/worksheets");

  let body;
  if (!folderParam) {
    body = (
      <>
        <div className="mb-8 flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
          <div>
            <h1 className="text-3xl font-bold tracking-tight text-gray-900">내 라이브러리</h1>
            <p className="mt-2 text-gray-500">교재 폴더를 열어 워크시트를 꺼내 쓰세요.</p>
          </div>
          {stats && (
            <div className="flex gap-6 text-sm text-gray-600">
              <span className="flex items-center gap-2"><BookOpen className="h-4 w-4 text-primary" /><b className="text-gray-900" data-testid="text-total-worksheets">{stats.totalWorksheets}</b>개 워크시트</span>
              <span className="flex items-center gap-2"><ListChecks className="h-4 w-4 text-primary" /><b className="text-gray-900" data-testid="text-total-questions">{stats.totalQuestions}</b>문항</span>
            </div>
          )}
        </div>
        <FolderOverview folders={folders} worksheets={worksheets} />
      </>
    );
  } else if (folderParam === "unfiled" || folderParam === "all") {
    body = <FolderContents key={folderParam} view={{ kind: folderParam }} worksheets={worksheets} folders={folders} onLeave={leave} />;
  } else {
    const folder = /^\d+$/.test(folderParam) ? folders.find((f) => f.id === Number(folderParam)) : undefined;
    body = folder
      ? <FolderContents key={folder.id} view={{ kind: "folder", folder }} worksheets={worksheets} folders={folders} onLeave={leave} />
      : (
        <div className="rounded-xl border border-dashed border-gray-300 bg-white py-16 text-center">
          <FolderX className="mx-auto mb-3 h-10 w-10 text-gray-300" />
          <h2 className="text-lg font-semibold text-gray-900" data-testid="text-folder-not-found">교재 폴더를 찾을 수 없습니다</h2>
          <p className="mt-1 text-sm text-gray-500">삭제되었거나 잘못된 주소입니다.</p>
          <Button asChild variant="outline" className="mt-5"><Link href="/worksheets">교재 폴더 목록으로</Link></Button>
        </div>
      );
  }

  return <div className="container mx-auto max-w-6xl px-4 py-8">{body}</div>;
}
