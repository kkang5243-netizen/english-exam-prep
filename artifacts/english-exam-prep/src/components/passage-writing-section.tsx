import type { ReadingWorkbook } from "@workspace/api-client-react";
import { Button } from "@/components/ui/button";

const QUESTIONS = [
  {
    title: "Main Idea · 중심 생각",
    prompt: "Write the main idea of the passage in one English sentence.",
    guide: "지문 전체의 중심 생각을 영어 한 문장으로 쓰세요.",
    key: "mainIdea",
  },
  {
    title: "Supporting Sentence 1 · 뒷받침 문장",
    prompt: "Copy one sentence from the passage that supports the main idea.",
    guide: "1번의 중심 생각을 뒷받침하는 문장 하나를 지문에서 찾아 그대로 쓰세요.",
    key: "supportingSentence1",
  },
  {
    title: "Supporting Sentence 2 · 추가 근거",
    prompt: "Find another sentence or phrase from the passage that supports the main idea.",
    guide: "다른 뒷받침 문장이나 근거 구절을 찾아 쓰세요. 지문이 짧아 다른 근거가 없다면 같은 문장을 활용해도 됩니다.",
    key: "supportingSentence2",
  },
  {
    title: "Explain the Evidence · 근거 연결",
    prompt: "Explain how the evidence you chose supports the main idea in one or two English sentences.",
    guide: "고른 근거가 중심 생각을 어떻게 뒷받침하는지 영어 1~2문장으로 설명하세요. 개인 의견이 아니라 지문에 근거해 쓰세요.",
    key: "explanation",
  },
] as const;

export function PassageWritingSection({
  workbook, onGenerate, isGenerating,
}: {
  workbook?: ReadingWorkbook | null;
  onGenerate?: () => void;
  isGenerating?: boolean;
}) {
  return (
    <div className="space-y-4" data-testid="section-discussion">
      <div className="pdf-block break-inside-avoid border-b-2 border-slate-800 pb-3">
        <h4 className="text-xl font-bold text-gray-900">Main Idea &amp; Supporting Sentences</h4>
        <p className="mt-1 text-sm text-gray-600">서술형 대비 4문항 · 중심 생각 찾기 → 근거 문장 찾기 → 중심 생각과 근거 연결하기</p>
      </div>
      {!workbook?.passageWriting && onGenerate && (
        <div className="no-print rounded-md border border-dashed bg-gray-50 p-3 text-sm text-gray-600">
          <p className="mb-2">학생용 4문항은 바로 사용할 수 있습니다. 교사용 예시 답안과 채점 핵심은 생성 후 11번 정답지에 저장됩니다.</p>
          <Button onClick={onGenerate} disabled={isGenerating} data-testid="button-generate-passage-writing">
            {isGenerating ? "서술형 답안 생성 중..." : "서술형 예시 답안 생성"}
          </Button>
        </div>
      )}
      {QUESTIONS.map((q, i) => (
        <div key={q.key} className="pdf-block break-inside-avoid space-y-2 rounded-md border border-slate-300 p-4" data-testid="discussion-question">
          <p className="text-sm font-bold text-slate-900">{i + 1}. {q.title}</p>
          <p lang="en" className="text-sm font-semibold text-slate-800">{q.prompt}</p>
          <p className="text-xs leading-relaxed text-gray-500">{q.guide}</p>
          <div aria-label={`${i + 1}번 답안 작성란`}>
            {Array.from({ length: i === 3 ? 3 : 2 }, (_, line) => <div key={line} className="h-9 border-b border-gray-300" />)}
          </div>
        </div>
      ))}
    </div>
  );
}

export function PassageWritingAnswers({ workbook }: { workbook: ReadingWorkbook }) {
  const writing = workbook.passageWriting;
  return (
    <div className="space-y-2" data-testid="passage-writing-answers">
      <h4 className="font-bold text-gray-900">7. 서술형 대비 예시 답안 · 4문항</h4>
      {!writing ? (
        <p className="pdf-block break-inside-avoid text-sm text-gray-500">아직 서술형 예시 답안이 없습니다. 7번 서술형 대비 탭에서 생성해주세요.</p>
      ) : (
        <>
          <p className="pdf-block break-inside-avoid text-xs text-gray-500">중심 생각과 설명은 지문에 맞는 다른 표현도 인정합니다. 2·3번은 지문 속 문장·구절인지, 중심 생각의 근거가 되는지 확인하세요.</p>
          {QUESTIONS.map((q, i) => (
            <div key={q.key} className="pdf-block break-inside-avoid space-y-2 rounded border p-3 text-sm" data-testid="answer-discussion-question">
              <p className="font-bold text-slate-900">{i + 1}. {q.title}</p>
              <p lang="en" className="leading-relaxed text-gray-900">{writing[q.key]}</p>
              <p className="text-gray-600"><span className="font-bold text-blue-700">채점 핵심: </span>{writing.gradingPoints[i]}</p>
            </div>
          ))}
        </>
      )}
    </div>
  );
}
