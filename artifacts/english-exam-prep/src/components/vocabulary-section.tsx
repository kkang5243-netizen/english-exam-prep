import { VocabularyItem } from "@workspace/api-client-react";
import { Button } from "@/components/ui/button";

function EmptyNotice({
  label,
  onGenerate,
  isGenerating,
}: {
  label: string;
  onGenerate?: () => void;
  isGenerating?: boolean;
}) {
  return (
    <div
      className="break-inside-avoid rounded-lg border border-dashed bg-gray-50 p-8 text-center space-y-3"
      data-testid={`empty-${label}`}
    >
      <p className="font-semibold text-gray-800">이 워크시트에는 {label} 데이터가 없습니다.</p>
      {onGenerate ? (
        <>
          <p className="text-sm text-gray-500">이전에 저장된 기록이라 단어장·구문독해가 아직 만들어지지 않았습니다.</p>
          <Button
            type="button"
            onClick={onGenerate}
            disabled={isGenerating}
            className="no-print"
            data-testid="button-generate-vocab-syntax"
          >
            {isGenerating ? "생성 중..." : "단어장·구문독해 추가 생성"}
          </Button>
        </>
      ) : (
        <p className="text-sm text-gray-500">새 워크시트를 만들어 {label}을(를) 생성해 주세요.</p>
      )}
    </div>
  );
}

export function VocabularySection({
  vocabulary,
  onGenerate,
  isGenerating,
}: {
  vocabulary: VocabularyItem[];
  onGenerate?: () => void;
  isGenerating?: boolean;
}) {
  const items = vocabulary ?? [];
  return (
    <div className="space-y-6" data-testid="section-vocabulary">
      <div className="flex items-end justify-between gap-4 border-b pb-3">
        <div>
          <h4 className="font-bold text-xl text-gray-900">단어장</h4>
          <p className="text-sm text-gray-500 mt-1">지문 속 핵심 어휘의 품사와 뜻, 예문을 정리했습니다.</p>
        </div>
        {items.length > 0 && <span className="text-sm text-gray-500 shrink-0">{items.length}개 단어</span>}
      </div>
      {items.length === 0 ? (
        <EmptyNotice label="단어장" onGenerate={onGenerate} isGenerating={isGenerating} />
      ) : (
        <div className="grid grid-cols-1 gap-3" data-testid="list-vocabulary">
          {items.map((v, i) => (
            <div
              key={i}
              className="vocab-row vocab-list-row break-inside-avoid pdf-block grid grid-cols-[2rem_1fr] sm:grid-cols-[2rem_minmax(0,2fr)_minmax(0,3fr)] gap-x-3 gap-y-1 rounded-lg border bg-white p-3"
              data-testid={`row-vocab-${i}`}
            >
              <span className="text-sm font-bold text-primary pt-1">{i + 1}</span>
              <div>
                <p className="font-serif text-lg font-bold text-gray-900">{v.word}</p>
                <p className="text-xs text-gray-500">{v.partOfSpeech}</p>
              </div>
              <div className="col-span-1 col-start-2 sm:col-start-3">
                <p className="text-sm font-semibold text-gray-800">{v.meaning}</p>
                <p className="mt-1 text-sm font-serif text-gray-600">{v.example}</p>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

export function VocabularyTest({ vocabulary }: { vocabulary: VocabularyItem[] }) {
  const items = vocabulary ?? [];
  return (
    <div className="space-y-6" data-testid="section-vocabulary-test">
      <div className="border-b-2 border-gray-900 pb-3">
        <h4 className="font-bold text-xl text-gray-900">단어 시험</h4>
        <p className="text-sm text-gray-600 mt-1">한국어 뜻을 보고 알맞은 영어 단어 또는 표현을 빈칸에 쓰세요.</p>
      </div>
      {items.length === 0 ? (
        <EmptyNotice label="단어 시험" />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-x-6 gap-y-3" data-testid="list-vocabulary-test">
          {items.map((v, i) => (
            <div
              key={i}
              className="vocab-row break-inside-avoid pdf-block grid grid-cols-[2rem_minmax(0,1fr)_minmax(0,1fr)] items-end gap-2"
              data-testid={`row-vocab-test-${i}`}
            >
              <span className="font-bold text-gray-700">{i + 1}.</span>
              <span className="text-base font-bold text-gray-900">{v.meaning}</span>
              <span className="h-8 border-b-2 border-gray-400" aria-label="영어 단어 쓰기" />
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

export function VocabularyAnswers({ vocabulary }: { vocabulary: VocabularyItem[] }) {
  const items = vocabulary ?? [];
  return (
    <div className="space-y-4" data-testid="section-vocabulary-answers">
      <h3 className="font-bold text-lg text-gray-800 border-b pb-2">단어 시험 정답 ({items.length}개)</h3>
      {items.length === 0 ? (
        <EmptyNotice label="단어 시험 정답" />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-x-6 gap-y-2" data-testid="list-vocabulary-answers">
          {items.map((v, i) => (
            <div
              key={i}
              className="vocab-row break-inside-avoid pdf-block grid grid-cols-[2rem_minmax(0,1fr)_minmax(0,1fr)] gap-2 rounded border bg-blue-50 px-3 py-2 text-sm"
              data-testid={`row-vocab-answer-${i}`}
            >
              <span className="font-bold text-gray-700">{i + 1}.</span>
              <span className="font-bold text-gray-900">{v.meaning}</span>
              <span className="font-serif font-semibold text-primary">{v.word}</span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
