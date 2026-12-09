import type { SyntaxItem } from "@workspace/api-client-react";
import { Button } from "@/components/ui/button";
import { buildUnits, hasForms, roleOf, usedRoles } from "@/components/syntax-roles";

/**
 * 구문독해 (성분 표시형): each phrase is underlined and its role abbreviation
 * (S, V, O, I.O, D.O, C, O.C, M) is written directly beneath it,
 * followed by its grammatical form (to부정사, 전치사구, 동명사구 ...).
 */
export function SyntaxLabeledSection({
  syntax,
  onGenerate,
  isGenerating,
  onAddForms,
  isAddingForms,
  onAddStudy,
  isAddingStudy,
}: {
  syntax: SyntaxItem[];
  onGenerate?: () => void;
  isGenerating?: boolean;
  onAddForms?: () => void;
  isAddingForms?: boolean;
  onAddStudy?: () => void;
  isAddingStudy?: boolean;
}) {
  const items = syntax ?? [];
  const legend = usedRoles(items);
  const showFormsButton = !!onAddForms && items.length > 0 && !hasForms(items);
  const missingStudy = items.filter((it) => !it.study).length;
  const showStudyButton = (!!onAddStudy || !!isAddingStudy) && items.length > 0 && missingStudy > 0;
  return (
    <div className="space-y-6" data-testid="section-syntax-labeled">
      <div className="flex items-end justify-between gap-4 border-b pb-3">
        <div>
          <h4 className="font-bold text-xl text-gray-900">구문독해 (성분 표시형)</h4>
          <p className="text-sm text-gray-500 mt-1">문장 아래에 성분(약자)과 문법 형태를 표시하고, 문장마다 공부할 문법의 기본 원칙·이 문장에서는·암기 포인트를 정리했습니다.</p>
        </div>
        {items.length > 0 && <span className="text-sm text-gray-500 shrink-0">{items.length}개 문장</span>}
      </div>

      {items.length > 0 && (
        <div className="pdf-block break-inside-avoid flex flex-wrap items-center gap-2 rounded-lg border bg-gray-50 px-3 py-2 text-xs">
          <span className="font-semibold text-gray-500 mr-1">약자 범례</span>
          {legend.map((r) => (
            <span key={r.label} className={`rounded border px-2 py-0.5 font-semibold ${r.box}`}>
              {r.tag} {r.name}
            </span>
          ))}
        </div>
      )}

      {showFormsButton && (
        <div className="no-print flex flex-col gap-2 rounded-lg border border-blue-200 bg-blue-50 p-3 sm:flex-row sm:items-center sm:justify-between">
          <p className="text-sm text-blue-900">
            이전에 만든 구문독해라 문법 형태(to부정사·전치사구·명사절 등)가 아직 없습니다. 기존 분석은 그대로 두고 형태만 추가할 수 있어요.
          </p>
          <Button type="button" size="sm" onClick={onAddForms} disabled={isAddingForms} data-testid="button-add-syntax-forms">
            {isAddingForms ? "추가 중..." : "문법 형태 추가"}
          </Button>
        </div>
      )}

      {showStudyButton && (
        <div className="no-print flex flex-col gap-2 rounded-lg border border-amber-200 bg-amber-50 p-3 sm:flex-row sm:items-center sm:justify-between" data-testid="banner-syntax-study">
          <p className="text-sm text-amber-900">
            {isAddingStudy
              ? "문장마다 문법 학습 상자를 만드는 중이에요. 1~2분 정도 걸려요."
              : `${missingStudy}개 문장에 문법 학습 상자(기본 원칙·이 문장에서는·암기 포인트)가 아직 없어요. 기존 분석은 그대로 두고 추가할 수 있어요.`}
          </p>
          {onAddStudy && (
            <Button type="button" size="sm" onClick={onAddStudy} disabled={isAddingStudy} data-testid="button-add-syntax-study">
              {isAddingStudy ? "만드는 중..." : "문법 학습 추가"}
            </Button>
          )}
        </div>
      )}

      {items.length === 0 ? (
        <div
          className="break-inside-avoid rounded-lg border border-dashed bg-gray-50 p-8 text-center space-y-3"
          data-testid="empty-syntax-labeled"
        >
          <p className="font-semibold text-gray-800">이 워크시트에는 구문독해 데이터가 없습니다.</p>
          {onGenerate ? (
            <Button type="button" onClick={onGenerate} disabled={isGenerating} className="no-print">
              {isGenerating ? "생성 중..." : "단어장·구문독해 추가 생성"}
            </Button>
          ) : (
            <p className="text-sm text-gray-500">먼저 5. 구문독해 자료를 생성해 주세요.</p>
          )}
        </div>
      ) : (
        <div className="space-y-6" data-testid="list-syntax-labeled">
          {items.map((item, i) => {
            const units = buildUnits(item.sentence, item.phrases);
            return (
              <div
                key={i}
                className="break-inside-avoid pdf-block space-y-3 border-b pb-5"
                data-testid={`entry-syntax-labeled-${i}`}
              >
                <div className="flex items-start gap-3">
                  <span className="pt-1 text-sm font-bold text-gray-400 shrink-0">{String(i + 1).padStart(2, "0")}</span>
                  <div lang="en" className="flex min-w-0 flex-1 flex-wrap items-start gap-x-2 gap-y-3">
                    {units.map((u, k) => {
                      const role = roleOf(u.label);
                      return (
                        <span key={k} className="inline-flex max-w-full flex-col items-center">
                          <span className="font-serif text-lg leading-snug text-gray-900 break-words text-center">
                            {u.lead}
                            <span
                              className={
                                role
                                  ? `border-b-2 ${role.line} pb-0.5`
                                  : "border-b-2 border-dashed border-gray-300 pb-0.5"
                              }
                            >
                              {u.text}
                            </span>
                            {u.trail}
                          </span>
                          <span
                            className={`mt-0.5 text-xs font-extrabold tracking-wide leading-none ${role ? role.tagColor : "text-transparent"}`}
                            aria-label={role ? role.name : undefined}
                          >
                            {role ? role.tag : "·"}
                          </span>
                          {u.form && (
                            <span className="mt-1 whitespace-nowrap rounded bg-gray-100 px-1.5 py-px text-xs font-medium leading-tight text-gray-700">
                              {u.form}
                            </span>
                          )}
                        </span>
                      );
                    })}
                  </div>
                </div>
                <div className="rounded-lg bg-gray-50 p-3 text-sm space-y-1">
                  <p>
                    <span className="font-semibold text-gray-500 mr-2">직역</span>
                    {item.literalTranslation}
                  </p>
                  <p>
                    <span className="font-semibold text-gray-500 mr-2">자연스러운 해석</span>
                    {item.naturalTranslation}
                  </p>
                </div>
                {item.study ? (
                  <div className="overflow-hidden rounded-lg border border-amber-200 text-sm" data-testid={`syntax-study-${i}`}>
                    <div className="flex items-center gap-2 bg-amber-50 px-3 py-1.5">
                      <span className="rounded bg-amber-500 px-1.5 py-0.5 text-[11px] font-bold text-white">문법</span>
                      <span className="font-bold text-amber-900">{item.study.point}</span>
                    </div>
                    <div className="grid gap-x-3 gap-y-1.5 px-3 py-2.5 sm:grid-cols-[5.5rem_minmax(0,1fr)]">
                      <span className="text-xs font-bold text-gray-500 pt-0.5">기본 원칙</span>
                      <p className="text-gray-900">{item.study.rule}</p>
                      <span className="text-xs font-bold text-gray-500 pt-0.5">이 문장에서는</span>
                      <p className="text-gray-800">{item.study.overview}</p>
                      <span className="text-xs font-bold text-rose-600 pt-0.5">암기 포인트</span>
                      <ul className="space-y-0.5">
                        {item.study.memorize.map((m, k) => (
                          <li key={k} className="flex gap-1.5 text-gray-900"><span className="text-rose-500">✓</span><span>{m}</span></li>
                        ))}
                      </ul>
                      {item.study.example && (
                        <>
                          <span className="text-xs font-bold text-gray-500 pt-0.5">예문 하나 더</span>
                          <p className="font-serif text-gray-700">{item.study.example}</p>
                        </>
                      )}
                    </div>
                  </div>
                ) : item.grammarNote && (
                  <p className="text-sm text-primary">
                    <span className="font-bold mr-2">핵심 문법</span>
                    {item.grammarNote}
                  </p>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
