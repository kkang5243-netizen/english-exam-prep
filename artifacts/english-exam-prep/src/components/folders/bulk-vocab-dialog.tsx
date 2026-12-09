import { useEffect, useRef, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import {
  addWorksheetSyntaxStudy, generateHardExam, generateVocabGrammar, generateWordRelations, getWorksheet, getGetWorksheetQueryKey, type WorksheetSummary,
} from "@workspace/api-client-react";
import { CheckCircle2, CircleAlert, Loader2, MinusCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Progress } from "@/components/ui/progress";
import { Checkbox } from "@/components/ui/checkbox";

// 이미 저장된 워크시트들에 영영 단어장(16~18번)과 유의어·반의어(19번)를 한꺼번에 채운다.
// 이미 있는 자료는 건드리지 않고, 빠진 것만 만든다. 창을 닫지 않고 기다려야 한다.

type Status = "waiting" | "checking" | "vocab" | "relations" | "exam" | "study" | "retry" | "done" | "skipped" | "failed";
type Row = { id: number; title: string; status: Status; message?: string };

const LABEL: Record<Status, string> = {
  waiting: "대기",
  checking: "확인 중",
  vocab: "영영 단어장·문법 만드는 중 (1~2분)",
  relations: "유의어·반의어 만드는 중",
  exam: "9번 시험지 최상 난이도로 만드는 중 (2~4분)",
  study: "5-2 문법 학습 상자 만드는 중 (1~2분)",
  retry: "잠시 후 다시 시도",
  done: "완료",
  skipped: "이미 있음",
  failed: "실패",
};
const WORKERS = 2;
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

function errorStatus(err: unknown) {
  return err && typeof err === "object" && "status" in err ? Number((err as { status?: number }).status) : undefined;
}
function errorMessage(err: unknown) {
  const data = err && typeof err === "object" ? (err as { data?: { error?: string } }).data : undefined;
  if (data?.error) return data.error;
  const s = errorStatus(err);
  if (s === 502 || s === 504) return "서버 응답이 늦어 끊겼어요. '실패한 것만 다시'를 눌러 주세요.";
  if (err instanceof Error && /[가-힣]/.test(err.message)) return err.message;
  return "만들지 못했어요. '실패한 것만 다시'를 눌러 주세요.";
}
const hasRelations = (words: { synonyms?: string[] | null; antonyms?: string[] | null }[]) =>
  words.some((w) => (w.synonyms?.length ?? 0) > 0 || (w.antonyms?.length ?? 0) > 0);

export function BulkVocabDialog({ open, onOpenChange, worksheets, scopeLabel }: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  worksheets: WorksheetSummary[];
  scopeLabel: string;
}) {
  const qc = useQueryClient();
  const [rows, setRows] = useState<Row[]>([]);
  const [running, setRunning] = useState(false);
  const [withExam, setWithExam] = useState(true);
  const stopRef = useRef(false);

  useEffect(() => {
    if (open && !running) setRows(worksheets.map((w) => ({ id: w.id, title: w.title, status: "waiting" })));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  // Leaving the page would stop the run; warn first.
  useEffect(() => {
    if (!running) return;
    const warn = (e: BeforeUnloadEvent) => { e.preventDefault(); e.returnValue = ""; };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [running]);

  const update = (id: number, patch: Partial<Row>) => setRows((rs) => rs.map((r) => (r.id === id ? { ...r, ...patch } : r)));

  async function withRetry<T>(id: number, step: Status, task: () => Promise<T>): Promise<T> {
    for (let attempt = 0; ; attempt += 1) {
      try {
        update(id, { status: step, message: undefined });
        return await task();
      } catch (err) {
        const s = errorStatus(err);
        const transient = s === 429 || s === 503 || s === 502 || s === 504 || s === 409;
        if (transient && attempt < 5 && !stopRef.current) {
          for (let left = s === 409 ? 20 : 45; left > 0 && !stopRef.current; left -= 1) {
            update(id, { status: "retry", message: `${left}초 뒤 다시 시도해요.` });
            await sleep(1000);
          }
          continue;
        }
        throw err;
      }
    }
  }

  async function runOne(id: number) {
    try {
      update(id, { status: "checking", message: undefined });
      const ws = await withRetry(id, "checking", () => getWorksheet(id));
      let vg = ws.vocabGrammar ?? null;
      let made = false;
      if (!vg) {
        vg = await withRetry(id, "vocab", () => generateVocabGrammar({ title: ws.title, passage: ws.passage, worksheetId: id }));
        made = true;
      }
      if (!hasRelations(vg.words)) {
        const res = await withRetry(id, "relations", () => generateWordRelations({ worksheetId: id }));
        vg = { ...vg, words: res.words };
        made = true;
      }
      let questions = ws.questions;
      if (withExam && !(questions.length > 0 && questions.every((q) => q.level === "최상"))) {
        questions = (await withRetry(id, "exam", () => generateHardExam(id))).questions;
        made = true;
      }
      let syntax = ws.syntax;
      if (syntax.length > 0 && syntax.some((it) => !it.study)) {
        syntax = (await withRetry(id, "study", () => addWorksheetSyntaxStudy(id))).syntax;
        made = true;
      }
      qc.setQueryData(getGetWorksheetQueryKey(id), { ...ws, vocabGrammar: vg, questions, syntax });
      update(id, made ? { status: "done", message: withExam ? "단어장·단어 시험지·5-2 문법 학습·18번·9번 시험지 저장됨" : "단어장·단어 시험지·5-2 문법 학습·18번 저장됨" } : { status: "skipped", message: "모두 있어요" });
    } catch (err) {
      update(id, { status: "failed", message: errorMessage(err) });
    }
  }

  async function start(onlyFailed: boolean) {
    const targets = rows.filter((r) => (onlyFailed ? r.status === "failed" : r.status !== "done" && r.status !== "skipped")).map((r) => r.id);
    if (!targets.length) return;
    stopRef.current = false;
    setRunning(true);
    targets.forEach((id) => update(id, { status: "waiting", message: undefined }));
    const queue = [...targets];
    await Promise.all(Array.from({ length: Math.min(WORKERS, queue.length) }, async () => {
      while (queue.length && !stopRef.current) {
        const id = queue.shift()!;
        await runOne(id);
      }
    }));
    setRunning(false);
  }

  const finished = rows.filter((r) => r.status === "done" || r.status === "skipped").length;
  const failed = rows.filter((r) => r.status === "failed").length;
  const pending = rows.length - finished - failed;
  const started = rows.some((r) => r.status !== "waiting");

  return (
    <Dialog open={open} onOpenChange={(o) => { if (!running) onOpenChange(o); }}>
      <DialogContent className="max-w-2xl" onInteractOutside={(e) => { if (running) e.preventDefault(); }}>
        <DialogHeader>
          <DialogTitle>단어장·단어 시험지·9번 시험지 한꺼번에 채우기</DialogTitle>
          <DialogDescription>
            {scopeLabel}의 워크시트 {rows.length}개에서 빠진 자료(단어장의 영영 뜻·유의어·반의어, 단어 시험지, 5-2 문법 학습, 18번 문법 20문제)를 만들고, 고르면 9번 시험지도 최상 난이도로 바꿔 저장해요.
            이미 있는 자료는 그대로 둬요. 하나에 30초~3분 걸리고, 끝날 때까지 이 창을 열어 두세요.
          </DialogDescription>
        </DialogHeader>

        <label className="flex items-start gap-2 rounded-md border border-rose-200 bg-rose-50 px-3 py-2 text-sm text-rose-900">
          <Checkbox checked={withExam} disabled={running} onCheckedChange={(v) => setWithExam(v === true)} className="mt-0.5" data-testid="checkbox-bulk-exam" />
          <span>9번 시험지도 <b>최상 난이도</b>로 바꾸기 <span className="text-rose-700">(기존 25문항은 새 문제로 바뀌어요. 이미 최상인 것은 건너뛰어요.)</span></span>
        </label>

        {started && (
          <div className="space-y-1">
            <Progress value={rows.length ? (finished / rows.length) * 100 : 0} />
            <p className="text-xs text-gray-500">완료 {finished} · 실패 {failed} · 남음 {pending}</p>
          </div>
        )}

        <div className="max-h-[50vh] space-y-1.5 overflow-y-auto pr-1" data-testid="list-bulk-vocab">
          {rows.map((r) => (
            <div key={r.id} className="flex items-start gap-3 rounded-md border px-3 py-2 text-sm">
              <span className="mt-0.5 shrink-0">
                {r.status === "done" ? <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                  : r.status === "skipped" ? <MinusCircle className="h-4 w-4 text-gray-400" />
                  : r.status === "failed" ? <CircleAlert className="h-4 w-4 text-destructive" />
                  : r.status === "waiting" ? <span className="block h-4 w-4 rounded-full border-2 border-gray-200" />
                  : <Loader2 className="h-4 w-4 animate-spin text-primary" />}
              </span>
              <div className="min-w-0 flex-1">
                <p className="truncate font-medium text-gray-900">{r.title}</p>
                <p className={`text-xs ${r.status === "failed" ? "text-destructive" : "text-gray-500"}`}>{LABEL[r.status]}{r.message ? ` · ${r.message}` : ""}</p>
              </div>
            </div>
          ))}
        </div>

        <DialogFooter className="gap-2 sm:gap-2">
          {running ? (
            <Button variant="outline" onClick={() => { stopRef.current = true; }} data-testid="button-bulk-stop">
              멈추기 (지금 만드는 것까지만)
            </Button>
          ) : (
            <>
              <Button variant="outline" onClick={() => onOpenChange(false)}>닫기</Button>
              {failed > 0 && <Button variant="outline" onClick={() => void start(true)} data-testid="button-bulk-retry">실패한 것만 다시</Button>}
              {pending > 0 && (
                <Button onClick={() => void start(false)} data-testid="button-bulk-start">
                  {started ? "이어서 하기" : `${rows.length}개 채우기 시작`}
                </Button>
              )}
            </>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
