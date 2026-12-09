import { useEffect, useRef, useState, type DragEvent } from "react";
import { Link } from "wouter";
import { useQueryClient } from "@tanstack/react-query";
import {
  extractPassageFromFile, generateWorksheet, generateVocabGrammar, saveWorksheet,
  getListWorksheetsQueryKey, getGetWorksheetStatsQueryKey, getListWorksheetFoldersQueryKey,
} from "@workspace/api-client-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Checkbox } from "@/components/ui/checkbox";
import { FolderPicker } from "@/components/folders/folder-picker";
import { useToast } from "@/hooks/use-toast";
import { EMPTY_FORM, fromForm } from "@/lib/classification";
import { folderHref } from "@/lib/folders";
import {
  loadBook, detectUnits, splitEvery, cutUnit, renderThumb, pageHint, MAX_UNIT_BYTES,
  type LoadedBook, type BookUnit,
} from "@/lib/book-units";
import { BookCopy, CheckCircle2, CircleAlert, Loader2, Plus, Play, Square, Trash2, UploadCloud, RotateCcw, ExternalLink } from "lucide-react";

type Status = "idle" | "cutting" | "reading" | "making" | "vocab" | "saving" | "waiting" | "done" | "failed";
interface Row extends BookUnit {
  include: boolean;
  status: Status;
  message?: string;
  worksheetId?: number;
  thumb?: string;
}

const STATUS_LABEL: Record<Status, string> = {
  idle: "대기",
  cutting: "유닛 쪽 자르는 중",
  reading: "영어 지문 읽는 중",
  making: "워크시트 만드는 중 (1~3분)",
  vocab: "영영 단어장·문법 20문제 만드는 중",
  saving: "저장하는 중",
  waiting: "요청이 많아 잠시 기다리는 중",
  done: "저장 완료",
  failed: "실패",
};

function errorMessage(err: unknown): string {
  if (err && typeof err === "object") {
    const data = (err as { data?: { error?: string } }).data;
    if (data?.error) return data.error;
    const status = (err as { status?: number }).status;
    if (status === 502 || status === 504) return "서버 응답이 늦어 끊겼습니다. 잠시 후 \"다시\"를 눌러 주세요.";
    if (err instanceof Error && err.message) {
      // Library errors are in English; show something a teacher can act on.
      if (/[가-힣]/.test(err.message)) return err.message;
      if (/fetch|network|Failed to fetch/i.test(err.message)) return "인터넷 연결이 끊겼거나 서버가 깨어나는 중입니다. 잠시 후 \"다시\"를 눌러 주세요.";
      return `처리 중 오류가 발생했습니다. "다시"를 눌러 주세요. (${err.message.slice(0, 120)})`;
    }
  }
  return "알 수 없는 오류가 발생했습니다.";
}

function errorStatus(err: unknown): number | undefined {
  return err && typeof err === "object" && "status" in err ? Number((err as { status?: number }).status) : undefined;
}

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

export function Book() {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const fileRef = useRef<HTMLInputElement>(null);
  const [book, setBook] = useState<LoadedBook | null>(null);
  const [fileName, setFileName] = useState("");
  const [loading, setLoading] = useState<{ done: number; total: number } | null>(null);
  const [dragging, setDragging] = useState(false);
  const [bookTitle, setBookTitle] = useState("");
  const [folderId, setFolderId] = useState<number | null>(null);
  const [rows, setRows] = useState<Row[]>([]);
  const [every, setEvery] = useState("8");
  const [running, setRunning] = useState(false);
  const stopRef = useRef(false);
  const rowsRef = useRef<Row[]>([]);
  rowsRef.current = rows;

  useEffect(() => {
    if (!running) return;
    const warn = (e: BeforeUnloadEvent) => { e.preventDefault(); };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [running]);

  // Small picture of each unit's first page so the teacher can check the split.
  useEffect(() => {
    if (!book) return;
    let cancelled = false;
    (async () => {
      for (const row of rowsRef.current.slice(0, 40)) {
        if (cancelled) return;
        if (row.thumb || row.start < 1 || row.start > book.pageCount) continue;
        try {
          const thumb = await renderThumb(book, row.start);
          if (cancelled) return;
          setRows((prev) => prev.map((r) => (r.key === row.key && r.start === row.start ? { ...r, thumb } : r)));
        } catch { /* thumbnail is optional */ }
      }
    })();
    return () => { cancelled = true; };
  }, [book, rows.map((r) => `${r.key}:${r.start}`).join("|")]); // eslint-disable-line react-hooks/exhaustive-deps

  function toRows(units: BookUnit[]): Row[] {
    return units.map((u) => ({ ...u, include: true, status: "idle" as Status }));
  }

  async function handleFile(file: File) {
    if (running) return;
    if (file.type !== "application/pdf" && !file.name.toLowerCase().endsWith(".pdf")) {
      toast({ title: "PDF 파일만 올릴 수 있어요", variant: "destructive" });
      return;
    }
    setLoading({ done: 0, total: 0 });
    setBook(null);
    setRows([]);
    try {
      const loaded = await loadBook(file, (done, total) => setLoading({ done, total }));
      setBook(loaded);
      setFileName(file.name);
      setBookTitle((t) => t || file.name.replace(/\.pdf$/i, ""));
      const units = loaded.hasText ? detectUnits(loaded) : [];
      setRows(toRows(units));
      toast(units.length
        ? { title: `${units.length}개 유닛을 찾았어요`, description: "쪽 범위를 확인하고 필요하면 고친 뒤 만들기를 누르세요." }
        : { title: "유닛을 자동으로 찾지 못했어요", description: loaded.hasText ? "아래에서 유닛을 직접 추가하거나 일정한 쪽수로 나눠 주세요." : "글자가 없는 스캔 PDF예요. 유닛 쪽 범위를 직접 넣어 주세요." });
    } catch (err) {
      toast({ title: "PDF를 열지 못했어요", description: errorMessage(err), variant: "destructive" });
    } finally {
      setLoading(null);
      if (fileRef.current) fileRef.current.value = "";
    }
  }

  function onDrop(e: DragEvent<HTMLDivElement>) {
    e.preventDefault();
    setDragging(false);
    const file = e.dataTransfer.files[0];
    if (file) void handleFile(file);
  }

  function update(key: string, patch: Partial<Row>) {
    setRows((prev) => prev.map((r) => (r.key === key ? { ...r, ...patch } : r)));
  }

  function setPage(key: string, field: "start" | "end", value: string) {
    if (!book) return;
    const n = Math.max(1, Math.min(book.pageCount, Math.floor(Number(value) || 1)));
    setRows((prev) => prev.map((r) => (r.key === key ? { ...r, [field]: n, thumb: field === "start" ? undefined : r.thumb, hint: field === "start" ? pageHint(book, n) : r.hint, status: r.status === "done" ? r.status : "idle", message: undefined } : r)));
  }

  function addRow() {
    if (!book) return;
    const last = rows[rows.length - 1];
    const start = last ? Math.min(book.pageCount, last.end + 1) : 1;
    const end = Math.min(book.pageCount, start + 7);
    setRows((prev) => [...prev, { key: `manual-${Date.now()}`, name: `Unit ${prev.length + 1}`, start, end, hint: pageHint(book, start), include: true, status: "idle" }]);
  }

  async function withRetry<T>(key: string, step: Status, task: () => Promise<T>): Promise<T> {
    for (let attempt = 0; ; attempt += 1) {
      try {
        update(key, { status: step, message: undefined });
        return await task();
      } catch (err) {
        const status = errorStatus(err);
        if ((status === 429 || status === 503) && attempt < 8 && !stopRef.current) {
          const after = Number((err as { headers?: Headers }).headers?.get?.("Retry-After"));
          const wait = Math.min(600, Number.isFinite(after) && after > 0 ? after : 45);
          for (let left = wait; left > 0 && !stopRef.current; left -= 1) {
            update(key, { status: "waiting", message: `${left}초 뒤 다시 시도해요.` });
            await sleep(1000);
          }
          continue;
        }
        throw err;
      }
    }
  }

  async function runUnit(row: Row): Promise<boolean> {
    if (!book) return false;
    const title = `${bookTitle.trim() || "교재"} ${row.name}`.trim().slice(0, 200);
    try {
      if (row.start > row.end) throw new Error("시작 쪽이 끝 쪽보다 뒤에 있어요.");
      update(row.key, { status: "cutting", message: undefined });
      const blob = await cutUnit(book, row.start, row.end);
      if (blob.size > MAX_UNIT_BYTES) {
        throw new Error(`이 유닛 PDF가 ${(blob.size / 1024 / 1024).toFixed(1)}MB라 12MB를 넘어요. 끝 쪽을 줄여 본문 쪽만 넣어 주세요.`);
      }
      const { passage } = await withRetry(row.key, "reading", () =>
        extractPassageFromFile({ file: blob, fileName: `${title}.pdf`, fileType: "application/pdf" }));
      const content = await withRetry(row.key, "making", () => generateWorksheet({ title, passage }));
      let vocabGrammar = null;
      let note: string | undefined;
      try {
        vocabGrammar = await withRetry(row.key, "vocab", () => generateVocabGrammar({ title, passage, words: content.vocabulary }));
      } catch (err) {
        note = `영영 단어장·문법 20문제는 만들지 못했어요(${errorMessage(err)}). 워크시트 화면 16번 탭에서 다시 만들 수 있어요.`;
      }
      const saved = await withRetry(row.key, "saving", () => saveWorksheet({
        title,
        folderId,
        classification: fromForm({ ...EMPTY_FORM, unit: row.name }),
        passage,
        chunking: content.chunking,
        grammar: content.grammar,
        vocabulary: content.vocabulary,
        syntax: content.syntax,
        readingWorkbook: content.readingWorkbook,
        essayWorkbook: null,
        vocabGrammar,
        questions: content.questions,
      }));
      update(row.key, { status: "done", worksheetId: saved.id, message: note });
      return true;
    } catch (err) {
      update(row.key, { status: "failed", message: errorMessage(err) });
      return false;
    }
  }

  async function runAll(onlyFailed = false) {
    if (running || !book) return;
    const queue = rowsRef.current.filter((r) => r.include && (onlyFailed ? r.status === "failed" : r.status !== "done"));
    if (!queue.length) {
      toast({ title: onlyFailed ? "다시 할 유닛이 없어요" : "만들 유닛을 선택해 주세요" });
      return;
    }
    stopRef.current = false;
    setRunning(true);
    let ok = 0;
    for (const row of queue) {
      if (stopRef.current) break;
      const current = rowsRef.current.find((r) => r.key === row.key);
      if (!current) continue;
      if (await runUnit(current)) ok += 1;
      void queryClient.invalidateQueries({ queryKey: getListWorksheetsQueryKey() });
    }
    void queryClient.invalidateQueries({ queryKey: getGetWorksheetStatsQueryKey() });
    void queryClient.invalidateQueries({ queryKey: getListWorksheetFoldersQueryKey() });
    setRunning(false);
    toast({
      title: stopRef.current ? "중지했어요" : "유닛별 생성이 끝났어요",
      description: `${ok}개 유닛을 저장했어요.${queue.length - ok > 0 && !stopRef.current ? ` 실패한 ${queue.length - ok}개는 "실패한 유닛 다시"로 다시 할 수 있어요.` : ""}`,
    });
  }

  const selected = rows.filter((r) => r.include && r.status !== "done").length;
  const failed = rows.filter((r) => r.status === "failed").length;
  const done = rows.filter((r) => r.status === "done").length;

  return (
    <div className="container mx-auto max-w-5xl px-4 py-8">
      <div className="mb-8">
        <h1 className="text-3xl font-bold tracking-tight text-gray-900">교재 PDF 통째로 유닛별 만들기</h1>
        <p className="mt-2 text-gray-500">
          교재 한 권 PDF를 올리면 유닛마다 쪽을 나눠 각각 워크시트를 만들고 저장합니다. 유닛마다 기존 학습 자료 전체와 함께
          영영·영한·한영 단어장, 단어 시험 3종, 지문 문법 20문제가 들어갑니다.
        </p>
      </div>

      <Card className="mb-6 shadow-sm">
        <CardHeader>
          <CardTitle>1. 교재 PDF 올리기</CardTitle>
          <CardDescription>PDF는 이 컴퓨터에서 읽고 나눕니다. 서버에는 유닛별로 자른 쪽만 올라가요.</CardDescription>
        </CardHeader>
        <CardContent>
          <input ref={fileRef} type="file" accept=".pdf,application/pdf" className="hidden"
            onChange={(e) => { const f = e.target.files?.[0]; if (f) void handleFile(f); }} />
          <div role="button" tabIndex={0}
            onClick={() => !loading && !running && fileRef.current?.click()}
            onKeyDown={(e) => { if ((e.key === "Enter" || e.key === " ") && !loading && !running) { e.preventDefault(); fileRef.current?.click(); } }}
            onDragOver={(e) => { e.preventDefault(); setDragging(true); }}
            onDragLeave={() => setDragging(false)}
            onDrop={onDrop}
            className={`rounded-lg border-2 border-dashed px-5 py-8 text-center transition-colors ${dragging ? "border-primary bg-primary/5" : book ? "border-green-300 bg-green-50" : "border-gray-300 bg-gray-50 hover:border-primary/60 hover:bg-primary/5"} ${loading || running ? "cursor-wait" : "cursor-pointer"}`}>
            {loading ? (
              <>
                <Loader2 className="mx-auto h-8 w-8 animate-spin text-primary" />
                <p className="mt-3 text-sm font-semibold text-gray-800">교재를 읽는 중... {loading.total ? `${loading.done} / ${loading.total}쪽` : ""}</p>
              </>
            ) : book ? (
              <div className="flex items-center justify-center gap-3">
                <CheckCircle2 className="h-7 w-7 shrink-0 text-green-600" />
                <div className="min-w-0 text-left">
                  <p className="truncate text-sm font-semibold text-green-800">{fileName}</p>
                  <p className="text-xs text-green-700">{book.pageCount}쪽 · {book.hasText ? "글자 있는 PDF" : "스캔 PDF (유닛 범위를 직접 넣어 주세요)"} · 다른 교재를 올리려면 클릭</p>
                </div>
              </div>
            ) : (
              <>
                <BookCopy className="mx-auto h-9 w-9 text-primary" />
                <p className="mt-3 text-sm font-semibold text-gray-800">교재 PDF 한 권을 올려주세요</p>
                <p className="mt-1 text-xs text-gray-500">클릭해서 선택하거나 여기에 끌어놓기 · 크기 제한 없음</p>
              </>
            )}
          </div>
        </CardContent>
      </Card>

      {book && (
        <Card className="mb-6 shadow-sm">
          <CardHeader>
            <CardTitle>2. 유닛 확인</CardTitle>
            <CardDescription>
              자동으로 찾은 유닛과 쪽 범위예요. 본문(읽기 지문)이 들어 있는 쪽만 넣으면 더 정확하고 빨라요. 유닛 하나는 12MB를 넘지 않아야 합니다.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-5">
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-2">
                <Label htmlFor="book-title">교재 이름 (워크시트 제목 앞에 붙어요)</Label>
                <Input id="book-title" value={bookTitle} maxLength={120} disabled={running} onChange={(e) => setBookTitle(e.target.value)} placeholder="예: 중2 천재(이)" />
              </div>
              <FolderPicker id="book-folder" value={folderId} disabled={running} onChange={setFolderId} label="저장할 교재 폴더" />
            </div>

            {rows.length === 0 && (
              <div className="rounded-lg border border-dashed bg-gray-50 p-5 text-sm text-gray-600">
                유닛을 찾지 못했어요. 아래 <b>유닛 추가</b>로 직접 넣거나, 일정한 쪽수로 나눠 보세요.
              </div>
            )}

            <div className="space-y-3">
              {rows.map((row) => {
                const busy = !["idle", "done", "failed"].includes(row.status);
                return (
                  <div key={row.key} className={`grid grid-cols-[auto_1fr] gap-3 rounded-lg border p-3 sm:grid-cols-[auto_64px_1fr_auto] ${row.status === "done" ? "border-green-200 bg-green-50/60" : row.status === "failed" ? "border-red-200 bg-red-50/60" : "bg-white"}`}>
                    <Checkbox className="mt-2" checked={row.include} disabled={running} onCheckedChange={(c) => update(row.key, { include: c === true })} aria-label={`${row.name} 포함`} />
                    <div className="hidden h-[84px] w-16 overflow-hidden rounded border bg-gray-100 sm:block">
                      {row.thumb && <img src={row.thumb} alt={`${row.start}쪽 미리보기`} className="h-full w-full object-cover object-top" />}
                    </div>
                    <div className="min-w-0 space-y-2">
                      <div className="flex flex-wrap items-center gap-2">
                        <Input value={row.name} disabled={running} maxLength={80} onChange={(e) => update(row.key, { name: e.target.value })} className="h-9 w-full sm:w-80" aria-label="유닛 이름" />
                        <Input type="number" min={1} max={book.pageCount} value={row.start} disabled={running} onChange={(e) => setPage(row.key, "start", e.target.value)} className="h-9 w-20" aria-label="시작 쪽" />
                        <span className="text-sm text-gray-500">~</span>
                        <Input type="number" min={1} max={book.pageCount} value={row.end} disabled={running} onChange={(e) => setPage(row.key, "end", e.target.value)} className="h-9 w-20" aria-label="끝 쪽" />
                        <span className="text-xs text-gray-500">쪽 ({Math.max(0, row.end - row.start + 1)}쪽)</span>
                      </div>
                      {row.hint && <p className="truncate text-xs text-gray-500">{row.start}쪽: {row.hint}</p>}
                      <div className="flex flex-wrap items-center gap-2 text-sm">
                        {busy && <Loader2 className="h-4 w-4 animate-spin text-primary" />}
                        {row.status === "done" && <CheckCircle2 className="h-4 w-4 text-green-600" />}
                        {row.status === "failed" && <CircleAlert className="h-4 w-4 text-red-600" />}
                        <span className={row.status === "failed" ? "font-semibold text-red-700" : row.status === "done" ? "font-semibold text-green-700" : busy ? "font-semibold text-primary" : "text-gray-500"}>{STATUS_LABEL[row.status]}</span>
                        {row.worksheetId && (
                          <Link href={`/worksheets/${row.worksheetId}`} className="inline-flex items-center gap-1 text-primary underline">워크시트 열기 <ExternalLink className="h-3.5 w-3.5" /></Link>
                        )}
                      </div>
                      {row.message && <p className={`text-xs ${row.status === "failed" ? "text-red-700" : "text-gray-600"}`}>{row.message}</p>}
                    </div>
                    <div className="col-start-2 flex items-start gap-1 sm:col-start-auto">
                      {row.status === "failed" && !running && (
                        <Button type="button" size="sm" variant="outline" onClick={() => { stopRef.current = false; setRunning(true); void runUnit(row).finally(() => setRunning(false)); }}>
                          <RotateCcw className="mr-1 h-3.5 w-3.5" />다시
                        </Button>
                      )}
                      <Button type="button" size="icon" variant="ghost" disabled={running} aria-label={`${row.name} 삭제`} onClick={() => setRows((prev) => prev.filter((r) => r.key !== row.key))}>
                        <Trash2 className="h-4 w-4 text-gray-500" />
                      </Button>
                    </div>
                  </div>
                );
              })}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <Button type="button" variant="outline" disabled={running} onClick={addRow}><Plus className="mr-1 h-4 w-4" />유닛 추가</Button>
              <span className="ml-2 text-sm text-gray-500">또는</span>
              <Input type="number" min={1} value={every} disabled={running} onChange={(e) => setEvery(e.target.value)} className="h-9 w-20" aria-label="몇 쪽씩 나눌지" />
              <Button type="button" variant="outline" disabled={running} onClick={() => setRows(toRows(splitEvery(book.pageCount, Number(every) || 8)))}>쪽씩 나누기</Button>
              {book.hasText && (
                <Button type="button" variant="ghost" disabled={running} onClick={() => setRows(toRows(detectUnits(book)))}>자동으로 다시 찾기</Button>
              )}
            </div>
          </CardContent>
        </Card>
      )}

      {book && rows.length > 0 && (
        <Card className="shadow-sm">
          <CardHeader>
            <CardTitle>3. 유닛별로 만들기</CardTitle>
            <CardDescription>
              선택한 유닛을 하나씩 차례로 만들고 바로 저장합니다. 유닛 하나에 3~5분 정도 걸려요. 끝날 때까지 이 창을 닫지 마세요.
            </CardDescription>
          </CardHeader>
          <CardContent className="flex flex-wrap items-center gap-3">
            {!running ? (
              <>
                <Button type="button" disabled={selected === 0} onClick={() => void runAll(false)}>
                  <Play className="mr-2 h-4 w-4" />선택한 유닛 만들기 ({selected}개)
                </Button>
                {failed > 0 && (
                  <Button type="button" variant="outline" onClick={() => void runAll(true)}><RotateCcw className="mr-2 h-4 w-4" />실패한 유닛 다시 ({failed}개)</Button>
                )}
              </>
            ) : (
              <Button type="button" variant="outline" onClick={() => { stopRef.current = true; }}>
                <Square className="mr-2 h-4 w-4" />지금 유닛까지만 하고 멈추기
              </Button>
            )}
            <span className="text-sm text-gray-600">저장 완료 {done} / {rows.length}개</span>
            {done > 0 && (
              <Link href={folderHref(folderId)} className="text-sm text-primary underline">저장된 워크시트 보기</Link>
            )}
          </CardContent>
        </Card>
      )}

      {!book && !loading && (
        <div className="mt-6 flex items-start gap-3 rounded-lg bg-blue-50 p-4 text-sm text-blue-900">
          <UploadCloud className="mt-0.5 h-5 w-5 shrink-0" />
          <p>목차 쪽은 건너뛰고, 각 쪽 맨 위의 <b>Unit · Lesson · Chapter · Part</b> 제목으로 유닛 시작 쪽을 찾습니다. 찾은 범위는 만들기 전에 고칠 수 있어요.</p>
        </div>
      )}
    </div>
  );
}
