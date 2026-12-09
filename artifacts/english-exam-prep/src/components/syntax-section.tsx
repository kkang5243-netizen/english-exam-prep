import { Fragment } from "react";
import { SyntaxItem } from "@workspace/api-client-react";
import { Button } from "@/components/ui/button";
import { ALL_ROLES, buildSegments, roleOf } from "@/components/syntax-roles";

// Five summary cards; IO/DO are shown in the O card and OC in the C card.
const ROLES = ALL_ROLES.filter((r) => ["S", "V", "O", "C", "M"].includes(r.label)).map((r) =>
  r.label === "C" ? { ...r, name: "보어" } : r,
);

export function SyntaxSection({
  syntax,
  onGenerate,
  isGenerating,
}: {
  syntax: SyntaxItem[];
  onGenerate?: () => void;
  isGenerating?: boolean;
}) {
  const items = syntax ?? [];
  return (
    <div className="space-y-6" data-testid="section-syntax">
      <div className="flex items-end justify-between gap-4 border-b pb-3">
        <div>
          <h4 className="font-bold text-xl text-gray-900">구문독해</h4>
          <p className="text-sm text-gray-500 mt-1">문장의 구조와 해석을 먼저 공부해 보세요.</p>
        </div>
        {items.length > 0 && <span className="text-sm text-gray-500 shrink-0">{items.length}개 문장</span>}
      </div>

      {items.length > 0 && (
        <div className="flex flex-wrap items-center gap-2 rounded-lg border bg-gray-50 px-3 py-2 text-xs">
          <span className="font-semibold text-gray-500 mr-1">색상 범례</span>
          {ROLES.map((r) => (
            <span key={r.label} className={`rounded border px-2 py-0.5 font-semibold ${r.box}`}>
              {r.label} {r.name}
            </span>
          ))}
        </div>
      )}

      {items.length === 0 ? (
        <div
          className="break-inside-avoid rounded-lg border border-dashed bg-gray-50 p-8 text-center space-y-3"
          data-testid="empty-syntax"
        >
          <p className="font-semibold text-gray-800">이 워크시트에는 구문독해 데이터가 없습니다.</p>
          {onGenerate ? (
            <>
              <p className="text-sm text-gray-500">이전에 저장된 기록이라 구문독해가 아직 만들어지지 않았습니다.</p>
              <Button
                type="button"
                onClick={onGenerate}
                disabled={isGenerating}
                className="no-print"
                data-testid="button-generate-syntax"
              >
                {isGenerating ? "생성 중..." : "단어장·구문독해 추가 생성"}
              </Button>
            </>
          ) : (
            <p className="text-sm text-gray-500">새 워크시트를 만들어 구문독해를 생성해 주세요.</p>
          )}
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-6" data-testid="list-syntax">
          {items.map((item, i) => {
            const segs = buildSegments(item.sentence, item.phrases);
            return (
              <div
                key={i}
                className="break-inside-avoid pdf-block space-y-3 border-b pb-6"
                data-testid={`entry-syntax-${i}`}
              >
                <p className="font-serif text-lg leading-loose text-gray-900">
                  <span className="font-sans text-sm font-bold text-gray-400 mr-3">{String(i + 1).padStart(2, "0")}</span>
                  {segs.map((s, k) => {
                    const role = roleOf(s.label);
                    return (
                      <Fragment key={k}>
                        {role ? (
                          <span className={`rounded px-1 font-semibold ${role.mark}`}>{s.text}</span>
                        ) : (
                          s.text
                        )}
                      </Fragment>
                    );
                  })}
                </p>
                <div className="syntax-role-grid grid grid-cols-2 sm:grid-cols-5 gap-2">
                  {ROLES.map((r) => {
                    const texts = (item.phrases ?? [])
                      .filter((p) => roleOf(p.label)?.group === r.label)
                      .map((p) => {
                        const pr = roleOf(p.label);
                        const base = pr && pr.label !== r.label ? `(${pr.tag}) ${p.text}` : p.text;
                        return p.form?.trim() ? `${base} [${p.form.trim()}]` : base;
                      });
                    return (
                      <div key={r.label} className={`rounded-lg border p-2 min-w-0 ${r.box}`}>
                        <p className="text-[11px] font-bold">
                          {r.label} · {r.name}
                        </p>
                        <p className="mt-1 text-sm text-gray-800 break-words">{texts.length ? texts.join(" / ") : "—"}</p>
                      </div>
                    );
                  })}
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
                {item.grammarNote && (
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
