import type { SyntaxItem } from "@workspace/api-client-react";

const ROLES = [
  { label: "S", name: "주어", box: "bg-blue-50 border-blue-200 text-blue-800" },
  { label: "V", name: "동사", box: "bg-red-50 border-red-200 text-red-800" },
  { label: "O", name: "목적어", box: "bg-green-50 border-green-200 text-green-800" },
  { label: "C", name: "보어", box: "bg-purple-50 border-purple-200 text-purple-800" },
  { label: "M", name: "수식어", box: "bg-orange-50 border-orange-200 text-orange-800" },
] as const;

const FORMS = ["1형식", "2형식", "3형식", "4형식", "5형식"];

export function SyntaxPracticeSection({ syntax }: { syntax: SyntaxItem[] }) {
  const items = syntax ?? [];
  return (
    <div className="space-y-6" data-testid="section-syntax-practice">
      <div className="flex items-end justify-between gap-4 border-b pb-3">
        <div>
          <h4 className="font-bold text-xl text-gray-900">13. 구문독해 연습 시험지</h4>
          <p className="text-sm text-gray-500 mt-1">
            주절 기준으로 문장 형식(1~5형식)을 고르고, 문장을 / 로 끊어 S·V·O·C·M을 표시해 보세요.
          </p>
        </div>
        {items.length > 0 && <span className="text-sm text-gray-500 shrink-0">{items.length}개 문장</span>}
      </div>

      {items.length > 0 && (
        <div className="pdf-block break-inside-avoid flex flex-wrap items-center gap-2 rounded-lg border bg-gray-50 px-3 py-2 text-xs">
          <span className="font-semibold text-gray-500 mr-1">성분 표시</span>
          {ROLES.map((r) => (
            <span key={r.label} className={`rounded border px-2 py-0.5 font-semibold ${r.box}`}>
              {r.label} {r.name}
            </span>
          ))}
          <span className="text-gray-500 ml-1">해당 성분이 없으면 칸에 X 표시</span>
        </div>
      )}

      {items.length === 0 ? (
        <div
          className="break-inside-avoid rounded-lg border border-dashed bg-gray-50 p-8 text-center space-y-2"
          data-testid="empty-syntax-practice"
        >
          <p className="font-semibold text-gray-800">구문독해 연습에 사용할 문장이 없습니다.</p>
          <p className="text-sm text-gray-500">
            먼저 5. 구문독해 탭에서 구문독해 학습 자료를 생성하면, 같은 문장으로 연습 시험지가 만들어집니다.
          </p>
        </div>
      ) : (
        <div className="space-y-6" data-testid="list-syntax-practice">
          {items.map((item, i) => (
            <div
              key={i}
              className="break-inside-avoid pdf-block space-y-3 border-b pb-6"
              data-testid={`exercise-syntax-practice-${i}`}
            >
              <p lang="en" className="font-serif text-lg leading-loose text-gray-900" data-testid={`text-syntax-practice-sentence-${i}`}>
                <span className="font-sans text-sm font-bold text-gray-400 mr-3">{String(i + 1).padStart(2, "0")}</span>
                {item.sentence}
              </p>

              <div className="flex flex-wrap items-center gap-x-3 gap-y-2 text-sm" data-testid={`prompt-syntax-form-${i}`}>
                <span className="font-semibold text-gray-700">문장 형식 (주절 기준)</span>
                <span className="inline-block w-14 border-b border-gray-400 h-6" aria-label="형식 쓰는 칸" />
                <span className="text-gray-500">형식</span>
                <span className="text-xs text-gray-400">
                  {FORMS.map((f) => `□ ${f}`).join("   ")}
                </span>
              </div>

              <div>
                <p className="text-xs font-semibold text-gray-500 mb-1">문장을 옮겨 쓰고 / 로 끊은 뒤, 각 덩어리 아래에 S·V·O·C·M을 적으세요.</p>
                <div className="rounded-md border bg-white px-3" data-testid={`area-syntax-divide-${i}`}>
                  <div className="h-10 border-b border-gray-300" />
                  <div className="h-8" />
                </div>
              </div>

              <div className="syntax-role-grid grid grid-cols-2 sm:grid-cols-5 gap-2" data-testid={`grid-syntax-roles-${i}`}>
                {ROLES.map((r) => (
                  <div key={r.label} className={`rounded-lg border p-2 min-w-0 ${r.box}`}>
                    <p className="text-[11px] font-bold">
                      {r.label} · {r.name}
                    </p>
                    <div className="mt-1 h-12 rounded border border-dashed border-current/30 bg-white/70" />
                  </div>
                ))}
              </div>

              {item.naturalTranslation && (
                <p className="rounded-lg bg-gray-50 p-3 text-sm">
                  <span className="font-semibold text-gray-500 mr-2">해석 참고</span>
                  {item.naturalTranslation}
                </p>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
