import type { ReadingWorkbook } from "@workspace/api-client-react";
import { Button } from "@/components/ui/button";
import { PassageWritingAnswers } from "./passage-writing-section";
export { PassageWritingSection as DiscussionSection } from "./passage-writing-section";

type Props = {
  workbook: ReadingWorkbook | null | undefined;
  onGenerate?: () => void;
  isGenerating?: boolean;
};

const CIRCLED = ["①", "②", "③", "④"];
const GENERATE_LABEL = "영어 독해·순서·서술형 추가 생성";
const BLUE = "text-blue-700";

function EmptyNotice({
  testId,
  onGenerate,
  isGenerating,
}: {
  testId: string;
  onGenerate?: () => void;
  isGenerating?: boolean;
}) {
  return (
    <div
      className="break-inside-avoid pdf-block rounded-lg border border-dashed bg-gray-50 p-8 text-center space-y-3"
      data-testid={testId}
    >
      <p className="font-semibold text-gray-800">이 워크시트에는 영어 독해·순서·서술형 데이터가 없습니다.</p>
      <p className="text-sm text-gray-500">이전에 저장된 기록이라 아직 만들어지지 않았습니다. 아래 버튼으로 추가 생성할 수 있습니다.</p>
      {onGenerate && (
        <Button
          type="button"
          onClick={onGenerate}
          disabled={isGenerating}
          className="no-print"
          data-testid="button-generate-reading-workbook"
        >
          {isGenerating ? "생성 중..." : GENERATE_LABEL}
        </Button>
      )}
    </div>
  );
}

function SubHead({ en, ko, title }: { en: string; ko: string; title: string }) {
  return (
    <div className="border-b pb-1">
      <h4 className={`text-xs font-bold tracking-wide uppercase ${BLUE}`}>{title}</h4>
      <p className="text-xs text-gray-500">
        {en} / {ko}
      </p>
    </div>
  );
}

function Num({ n }: { n: number }) {
  return (
    <span className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-slate-800 text-xs font-bold text-white">
      {n}
    </span>
  );
}

function RuledLine() {
  return <div className="h-8 border-b border-gray-300" aria-hidden="true" />;
}

const RETELL = ["First,", "Then,", "After that,", "Finally,"];

export function ReadingWorkbookSection({ workbook, onGenerate, isGenerating }: Props) {
  if (!workbook) {
    return (
      <div className="space-y-6" data-testid="section-reading-workbook">
        <EmptyNotice testId="empty-reading-workbook" onGenerate={onGenerate} isGenerating={isGenerating} />
      </div>
    );
  }
  const order = workbook.orderItems ?? [];
  const comp = workbook.comprehension ?? [];
  return (
    <div className="space-y-8" data-testid="section-reading-workbook">
      <div className="border-b-2 border-slate-800 pb-3">
        <h4 className="text-xl font-bold text-gray-900">Put It in Order + Reading Comprehension</h4>
        <p className="mt-1 text-sm text-gray-600">
          Number the events in the order supported by the passage. Then retell the sequence. / 지문 순서대로 번호를 쓰고 흐름을 다시 정리하세요. / Choose the best answer. Each question has one correct answer. / 가장 알맞은 답 하나를 고르세요.
        </p>
      </div>

      <div className="space-y-3">
        <SubHead title="Put it in order" en="Number the events in the order supported by the passage." ko="지문 순서대로 번호를 쓰세요." />
        <p className="text-sm text-gray-800">Put the events in order.</p>
        <div className="space-y-2" data-testid="list-order-items">
          {order.map((o, i) => (
            <div key={i} className="pdf-block break-inside-avoid flex items-center gap-3" data-testid="order-item">
              <span className="h-8 w-8 shrink-0 rounded border-2 border-slate-700" aria-label="번호 쓰기" />
              <span className="text-sm text-gray-900">{o.statement}</span>
            </div>
          ))}
        </div>
      </div>

      <div className="pdf-block break-inside-avoid space-y-1" data-testid="retelling-blanks">
        <h4 className={`text-xs font-bold tracking-wide uppercase ${BLUE}`}>In my own words</h4>
        {RETELL.map((l) => (
          <div key={l}>
            <p className={`text-sm font-bold ${BLUE}`}>{l}</p>
            <RuledLine />
          </div>
        ))}
      </div>

      <div className="space-y-4">
        <SubHead title="Reading comprehension" en="Choose the best answer. Each question has one correct answer." ko="가장 알맞은 답 하나를 고르세요." />
        <p className="text-xs text-gray-500">총 {comp.length}문항 · 영어 4지선다</p>
        {comp.length < 10 && onGenerate && (
          <div className="no-print flex flex-wrap items-center justify-between gap-3 rounded-md border bg-blue-50 p-3">
            <p className="text-sm text-blue-900">기존 {comp.length}문항을 유지하고 10문항까지 추가할 수 있습니다.</p>
            <Button type="button" disabled={isGenerating} onClick={onGenerate} data-testid="button-expand-comprehension">
              {isGenerating ? "문항 추가 중..." : "영어 퀴즈 10문항으로 늘리기"}
            </Button>
          </div>
        )}
        {comp.map((q, i) => (
          <div key={i} className="pdf-block break-inside-avoid space-y-2" data-testid="comprehension-question">
            <div className="flex items-start gap-2">
              <Num n={i + 1} />
              <p className="text-sm font-bold text-slate-900">
                <span className={`mr-1 font-semibold ${BLUE}`}>[{q.category}]</span>
                {q.question}
              </p>
            </div>
            <ul className="space-y-1 pl-8 text-sm text-gray-900">
              {q.choices.map((c, j) => (
                <li key={j}>
                  {CIRCLED[j]} {c}
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>
    </div>
  );
}

export function ReadingWorkbookAnswers({ workbook }: { workbook: ReadingWorkbook }) {
  const order = workbook.orderItems ?? [];
  const sorted = [...order].sort((a, b) => a.correctPosition - b.correctPosition);
  const r = workbook.retellingSample;
  const retell: [string, string][] = [
    ["First,", r?.first],
    ["Then,", r?.then],
    ["After that,", r?.afterThat],
    ["Finally,", r?.finally],
  ];
  return (
    <div className="space-y-6" data-testid="reading-workbook-answers">
      <h3 className="border-b pb-2 text-lg font-bold text-gray-800">영어 독해·순서·서술형 정답</h3>

      <div className="space-y-2">
        <h4 className="font-bold text-gray-900">Put It in Order 정답</h4>
        {order.map((o, i) => (
          <div key={i} className="pdf-block break-inside-avoid flex items-center gap-3 rounded border bg-blue-50 px-3 py-2 text-sm" data-testid="answer-order-item">
            <span className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded border-2 border-slate-700 bg-white font-bold">
              {o.correctPosition}
            </span>
            <span>{o.statement}</span>
          </div>
        ))}
        <div className="pdf-block break-inside-avoid rounded border bg-white p-3 text-sm" data-testid="answer-order-summary">
          <p className="mb-1 font-semibold text-gray-800">지문 순서 정리</p>
          <ol className="list-decimal space-y-0.5 pl-5">
            {sorted.map((o, i) => (
              <li key={i}>{o.statement}</li>
            ))}
          </ol>
        </div>
      </div>

      <div className="pdf-block break-inside-avoid space-y-1 rounded border bg-blue-50 p-3 text-sm" data-testid="answer-retelling">
        <h4 className="font-bold text-gray-900">In My Own Words 모범 예시</h4>
        {retell.map(([l, t]) => (
          <p key={l}>
            <span className={`font-bold ${BLUE}`}>{l}</span> {t}
          </p>
        ))}
      </div>

      <div className="space-y-2">
        <h4 className="font-bold text-gray-900">Reading Comprehension 정답</h4>
        {(workbook.comprehension ?? []).map((q, i) => (
          <div key={i} className="pdf-block break-inside-avoid space-y-1 rounded border p-3 text-sm" data-testid="answer-comprehension-question">
            <p className="font-bold text-slate-900">
              {i + 1}. <span className={BLUE}>[{q.category}]</span> {q.question}
            </p>
            <ul className="space-y-0.5 pl-5">
              {q.choices.map((c, j) => (
                <li key={j} className={j === q.answerIndex ? "font-bold text-primary" : "text-gray-700"}>
                  <span
                    className={
                      j === q.answerIndex
                        ? "mr-1 inline-flex h-6 w-6 items-center justify-center rounded-full border-2 border-primary"
                        : "mr-1"
                    }
                  >
                    {CIRCLED[j]}
                  </span>
                  {c}
                </li>
              ))}
            </ul>
            <p className="text-gray-600">해설: {q.explanation}</p>
          </div>
        ))}
      </div>

      <PassageWritingAnswers workbook={workbook} />
    </div>
  );
}
