import type { EssayWorkbook } from "@workspace/api-client-react";
import { Loader2, Sparkles } from "lucide-react";
import { Button } from "@/components/ui/button";

export const ESSAY_SELF_CHECK = [
  "I started with a hook.",
  "I used facts from the passage.",
  "I wrote clear paragraphs.",
  "I checked grammar and spelling.",
  "I used strong vocabulary.",
];

const ESSAY_CRITERIA = [
  { item: "Hook · 도입", desc: "독자의 흥미를 끄는 첫 문장과 글의 중심 생각(주제문)이 분명한가" },
  { item: "Facts · 지문 근거", desc: "지문에서 확인할 수 있는 구체적 사실·예시를 정확하게 활용했는가 (지문에 없는 내용 지어내기 감점)" },
  { item: "Paragraphs · 문단 구성", desc: "도입–본론–결론이 구분되고, 각 문단이 하나의 생각을 다루는가" },
  { item: "Grammar · 문법·철자", desc: "시제·수 일치·관사·철자 오류가 의미 전달을 방해하지 않는가" },
  { item: "Vocabulary · 어휘", desc: "지문의 핵심 어휘와 연결어(First, In addition, Therefore 등)를 적절히 사용했는가" },
];

export function EssayFinalDraft({ title }: { title: string }) {
  return (
    <div className="space-y-6" data-testid="section-essay-final-draft">
      <div className="pdf-block break-inside-avoid space-y-4">
        <div className="writing-header border-2 border-black">
          <div className="text-center py-4 px-4 border-b-2 border-black">
            <p className="text-xs font-bold tracking-widest text-gray-500">ESSAY</p>
            <h2 className="text-2xl font-black text-black mt-1">Essay Final Draft</h2>
            <p className="text-sm font-semibold text-gray-600 mt-1">{title}</p>
          </div>
          <div className="grid grid-cols-3 divide-x-2 divide-black text-sm font-semibold">
            <div className="px-4 py-2">학년/반</div>
            <div className="px-4 py-2">이름</div>
            <div className="px-4 py-2">날짜</div>
          </div>
        </div>
        <div className="rounded-lg border bg-gray-50 p-4 space-y-2">
          <p className="text-sm font-semibold text-gray-900">Write a clear essay using facts from the passage. Plan, draft, and revise.</p>
          <p className="text-sm text-gray-700" data-testid="text-essay-topic">
            <span className="font-bold mr-2">Topic</span>
            Explain the main idea of the passage and support your thinking with details from the passage.
          </p>
          <p className="text-xs text-gray-500">지문의 중심 생각을 설명하고, 지문 속 사실과 예시로 뒷받침하세요.</p>
        </div>
        <div className="flex items-end gap-3">
          <span className="font-bold text-gray-900 shrink-0">Title</span>
          <div className="h-8 flex-1 border-b border-gray-400" aria-label="에세이 제목 쓰는 칸" />
        </div>
      </div>

      <div className="pdf-block break-inside-avoid rounded-lg border border-gray-300 bg-white px-4" data-testid="area-essay-lines">
        {Array.from({ length: 18 }).map((_, i) => (
          <div key={i} className="h-6 border-b border-gray-300 last:border-b-0" />
        ))}
      </div>

      <div className="pdf-block break-inside-avoid rounded-lg border p-4" data-testid="list-essay-selfcheck">
        <p className="text-sm font-black tracking-widest text-gray-900 mb-2">SELF-CHECK</p>
        <ul className="grid gap-1.5 sm:grid-cols-2">
          {ESSAY_SELF_CHECK.map((c, i) => (
            <li key={i} className="flex items-center gap-2 text-sm text-gray-800">
              <span className="inline-block h-4 w-4 shrink-0 border border-gray-500 bg-white" />
              {c}
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}

export function EssayAnswers({
  title,
  essayWorkbook,
  onGenerate,
  isGenerating = false,
}: {
  title: string;
  essayWorkbook?: EssayWorkbook | null;
  onGenerate?: () => void;
  isGenerating?: boolean;
}) {
  if (!essayWorkbook) {
    return (
      <div className="rounded-lg border border-dashed bg-gray-50 p-8 text-center space-y-3" data-testid="empty-essay-answers">
        <p className="font-semibold text-gray-800">아직 에세이 모범답안이 없습니다.</p>
        <p className="text-sm text-gray-500">이 지문의 중심 생각과 근거를 바탕으로 교사용 예시 에세이를 생성합니다. 14번 학생용 시트는 지금 바로 출력할 수 있습니다.</p>
        {onGenerate ? (
          <Button onClick={onGenerate} disabled={isGenerating} data-testid="button-generate-essay">
            {isGenerating ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Sparkles className="mr-2 h-4 w-4" />}
            {isGenerating ? "모범답안 생성 중..." : "에세이 모범답안 생성"}
          </Button>
        ) : (
          <p className="text-xs text-gray-400">저장 후 생성할 수 있습니다.</p>
        )}
      </div>
    );
  }

  return (
    <div className="space-y-6" data-testid="section-essay-answers">
      <div className="pdf-block break-inside-avoid border-b-2 border-gray-900 pb-3">
        <h4 className="font-bold text-xl text-gray-900">15. 에세이 모범답안 — {title}</h4>
        <p className="text-sm text-gray-600 mt-1">교사용 · Essay Final Draft 예시</p>
      </div>
      <p className="pdf-block break-inside-avoid answer-box rounded-md border border-blue-100 bg-blue-50 p-3 text-sm text-gray-800" data-testid="text-essay-notice">
        예시 답안이며 유일한 정답이 아닙니다. 지문 근거와 논리가 맞는 다른 답안도 인정합니다.
      </p>
      <div className="pdf-block break-inside-avoid">
        <p className="text-xs font-semibold text-gray-500">Sample Title</p>
        <p lang="en" className="text-lg font-bold text-gray-900" data-testid="text-essay-sample-title">{essayWorkbook.sampleTitle}</p>
      </div>
      {essayWorkbook.sampleParagraphs.map((p, i) => (
        <p key={i} lang="en" className="pdf-block break-inside-avoid font-serif text-base leading-8 text-gray-900 indent-6" data-testid={`text-essay-paragraph-${i}`}>
          {p}
        </p>
      ))}
      {essayWorkbook.keyPoints.length > 0 && (
        <div className="pdf-block break-inside-avoid rounded-lg border bg-amber-50 border-amber-200 p-4">
          <p className="text-sm font-bold text-amber-800 mb-2">핵심 포인트</p>
          <ul className="space-y-1">
            {essayWorkbook.keyPoints.map((k, i) => (
              <li key={i} className="text-sm text-gray-800" data-testid={`text-essay-keypoint-${i}`}>• {k}</li>
            ))}
          </ul>
        </div>
      )}
      <div className="pdf-block break-inside-avoid rounded-lg border p-4">
        <p className="text-sm font-bold text-gray-900 mb-2">채점 기준 (SELF-CHECK 5항목, 각 2점 · 총 10점)</p>
        <ul className="space-y-1.5">
          {ESSAY_CRITERIA.map((c) => (
            <li key={c.item} className="text-sm text-gray-700">
              <span className="font-semibold text-gray-900 mr-2">{c.item}</span>{c.desc}
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}
