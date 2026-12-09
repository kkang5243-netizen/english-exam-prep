import { useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from "react";
import type { MockExamConfig, MockExamQuestion } from "@workspace/api-client-react";
import { ensurePdfFonts } from "@/lib/pdf-fonts";
import "./school-exam-paper.css";

const CIRCLES = ["①", "②", "③", "④", "⑤"];
const QUESTION_GAP = 18;
const EPS = 0.5;

export type PaperItem = {
  q: MockExamQuestion;
  /** "1." / "[서술형 1]" — printed on the student paper */
  numberText: string;
  /** "1번" / "서술형 1" — used on the teacher answer sheet */
  label: string;
  subjective: boolean;
};

/** School papers print 선택형 first (1, 2, 3 …) and 서답형 after ([서술형 1] …). */
export function orderForSchoolPaper(questions: MockExamQuestion[]): PaperItem[] {
  const objective = questions.filter((q) => q.format === "multiple_choice");
  const subjective = questions.filter((q) => q.format !== "multiple_choice");
  return [
    ...objective.map((q, i) => ({ q, numberText: `${i + 1}.`, label: `${i + 1}번`, subjective: false })),
    ...subjective.map((q, i) => ({ q, numberText: `[서술형 ${i + 1}]`, label: `서술형 ${i + 1}`, subjective: true })),
  ];
}

function fmtPoints(p: number) {
  return `[${Math.round(p * 10) / 10}점]`;
}

function stripChoiceMarker(choice: string) {
  // Keep choices that are only a position label, e.g. "(1)" for 문장 삽입.
  return choice.replace(/^\s*(?:[①②③④⑤]|\(\d\)|\d[.)])\s*/, "") || choice.trim();
}

/** 2026-12 → 2026학년도, 2027-02 → 2026학년도 (Korean school year starts in March). */
function schoolYear(examDate?: string | null) {
  const d = examDate ? new Date(examDate) : new Date();
  const valid = !Number.isNaN(d.getTime()) ? d : new Date();
  return valid.getMonth() < 2 ? valid.getFullYear() - 1 : valid.getFullYear();
}

function examHeading(config: MockExamConfig) {
  const type = config.examType?.trim() || "정기고사";
  const withSemester = /학기/.test(type) ? type : `${config.semester}학기 ${type}`;
  return `${schoolYear(config.examDate)}학년도 ${withSemester}`;
}

type Part = { kind: "banner" | "prompt" | "passage" | "passage-after" | "choices" | "answer"; keepWithNext: boolean; node: (flags: PartFlags) => ReactNode };
type PartFlags = { capTop: boolean; capBottom: boolean };

function buildParts(item: PaperItem, isFirstSubjective: boolean, hasObjective: boolean): Part[] {
  const { q } = item;
  const parts: Part[] = [];
  if (isFirstSubjective && hasObjective) {
    parts.push({ kind: "banner", keepWithNext: true, node: () => <div className="sp-banner"><div>서답형</div></div> });
  }
  parts.push({
    kind: "prompt",
    keepWithNext: true,
    node: () => (
      <div className="sp-prompt">
        <span className="sp-no">{item.numberText}</span>
        <span className="sp-text">{q.question} <span className="sp-pts">{fmtPoints(q.points)}</span></span>
      </div>
    ),
  });
  const passageLines = (q.passage ?? "").replace(/\r\n?/g, "\n").split("\n").map((l) => l.trimEnd());
  // Collapse blank lines; the box padding already separates paragraphs.
  const paragraphs = q.passage ? passageLines.filter((l) => l.trim().length > 0) : [];
  paragraphs.forEach((text, i) => {
    parts.push({
      kind: "passage",
      keepWithNext: false,
      node: ({ capTop, capBottom }) => (
        <div className={`sp-passage${capTop || i === 0 ? " sp-cap-top" : ""}${capBottom || i === paragraphs.length - 1 ? " sp-cap-bottom" : ""}`}>{text}</div>
      ),
    });
  });
  if (paragraphs.length) parts.push({ kind: "passage-after", keepWithNext: true, node: () => <div className="sp-passage-after" /> });

  if (q.format === "multiple_choice" && q.choices?.length) {
    const choices = q.choices.map(stripChoiceMarker);
    const oneLine = choices.every((c) => !c.includes("\n"));
    const tiny = oneLine && choices.length === 5 && choices.every((c) => c.length <= 4);
    const short = oneLine && choices.every((c) => c.length <= 16);
    parts.push({
      kind: "choices",
      keepWithNext: false,
      node: () => (
        <div className={`sp-choices${tiny ? " sp-five" : short ? " sp-two" : ""}`}>
          {choices.map((c, i) => (
            <div key={i} className="sp-choice"><span>{CIRCLES[i] ?? `(${i + 1})`}</span><span>{c}</span></div>
          ))}
        </div>
      ),
    });
  } else if (q.format !== "multiple_choice") {
    const long = q.format === "essay" || q.format === "writing";
    parts.push({
      kind: "answer",
      keepWithNext: false,
      node: () => <div className={`sp-answer ${long ? "sp-long" : "sp-short"}`}>답:</div>,
    });
  }
  return parts;
}

type Segment = { item: number; parts: number[]; endsQuestion: boolean };
type PageLayout = { cols: [Segment[], Segment[]] };
type PaperLayout = { pages: PageLayout[]; endAt: { page: number; side: number } };

function paginate(heights: number[][], keep: boolean[][], firstCap: number, nextCap: number, endH: number): PaperLayout {
  const pages: PageLayout[] = [{ cols: [[], []] }];
  let page = 0;
  let side = 0;
  let used = 0;
  const cap = () => (page === 0 ? firstCap : nextCap);
  const nextColCap = () => (side === 0 ? cap() : nextCap);
  const nextCol = () => {
    if (side === 0) side = 1;
    else { page += 1; side = 0; pages.push({ cols: [[], []] }); }
    used = 0;
  };
  const col = () => pages[page].cols[side];
  const push = (item: number, parts: number[], endsQuestion: boolean, h: number) => {
    const c = col();
    const last = c[c.length - 1];
    if (last && last.item === item && !last.endsQuestion) { last.parts.push(...parts); last.endsQuestion = endsQuestion; }
    else c.push({ item, parts, endsQuestion });
    used += h;
  };

  heights.forEach((hs, item) => {
    const total = hs.reduce((a, b) => a + b, 0) + QUESTION_GAP;
    const all = hs.map((_, i) => i);
    if (used + total <= cap() + EPS) { push(item, all, true, total); return; }
    if (used > 0 && total <= nextColCap() + EPS) { nextCol(); push(item, all, true, total); return; }

    // Taller than a column: split between parts, keeping prompts/banners with what follows.
    const groups: number[][] = [];
    let cur: number[] = [];
    hs.forEach((_, i) => {
      cur.push(i);
      if (!keep[item][i] || i === hs.length - 1) { groups.push(cur); cur = []; }
    });
    groups.forEach((g, gi) => {
      const isLast = gi === groups.length - 1;
      const h = g.reduce((a, i) => a + hs[i], 0) + (isLast ? QUESTION_GAP : 0);
      if (used > 0 && used + h > cap() + EPS) nextCol();
      push(item, g, isLast, h);
    });
  });

  // "끝" mark after the last question
  if (used + endH > cap() + EPS) nextCol();
  return { pages, endAt: { page, side } };
}

type Props = {
  title: string;
  config: MockExamConfig;
  items: PaperItem[];
  /** Fixed sheets for print / PDF capture are rendered inside this root. */
  rootId?: string;
  /** Width the preview should fit into (px). Sheets are scaled down, never up. */
  previewWidth?: number;
  hidden?: boolean;
  onPagesChange?: (count: number) => void;
};

export function SchoolExamPaper({ title, config, items, rootId = "school-paper-root", previewWidth, hidden, onPagesChange }: Props) {
  const [fontsReady, setFontsReady] = useState(false);
  const [layout, setLayout] = useState<PaperLayout | null>(null);
  const measureRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let alive = true;
    ensurePdfFonts().catch(() => undefined).finally(() => { if (alive) setFontsReady(true); });
    return () => { alive = false; };
  }, []);

  const hasObjective = items.some((i) => !i.subjective);
  const firstSubjective = items.findIndex((i) => i.subjective);
  const parts = useMemo(
    () => items.map((it, idx) => buildParts(it, idx === firstSubjective, hasObjective)),
    [items, firstSubjective, hasObjective],
  );

  const objectiveCount = items.filter((i) => !i.subjective).length;
  const subjectiveCount = items.length - objectiveCount;
  const totalPoints = Math.round(items.reduce((a, i) => a + i.q.points, 0) * 10) / 10;
  const heading = examHeading(config);

  const header = (
    <div className="sp-head">
      <div className="sp-head-top">
        <span>{config.region ? `${config.region} ` : ""}{config.schoolName}</span>
        <span>{title}</span>
      </div>
      <div className="sp-title-box">
        <div className="sp-title">{heading}</div>
        <div className="sp-subject">영어 · {config.grade}학년</div>
      </div>
      <table className="sp-id-table">
        <tbody>
          <tr>
            <td className="sp-th">과목</td><td>영어</td>
            <td className="sp-th">학년</td><td>{config.grade}</td>
            <td className="sp-th">반</td><td></td>
            <td className="sp-th">번호</td><td></td>
            <td className="sp-th">이름</td><td style={{ width: "22%" }}></td>
          </tr>
        </tbody>
      </table>
      <div className="sp-notice">
        ※ 선택형 {objectiveCount}문항{subjectiveCount ? `, 서답형 ${subjectiveCount}문항` : ""} · 총 {totalPoints}점 · 시험 시간 {config.examMinutes}분<br />
        ※ 선택형은 OMR 답안지에, 서답형은 답안지의 해당 칸에 작성하시오. 문항별 배점은 각 문항 끝에 표시되어 있습니다.
      </div>
    </div>
  );
  const runHeader = (
    <div className="sp-run">
      <span>{heading} · 영어 {config.grade}학년</span>
      <span>{config.schoolName}</span>
    </div>
  );
  const endMark = (
    <div className="sp-end">
      &lt; 끝 &gt;
      <div className="sp-end-note">답안지의 해당란에 필요한 내용을 정확히 기입(표기)했는지 확인하시오.</div>
    </div>
  );
  const footer = (n: number, total: number) => (
    <div className="sp-foot">
      <span>{config.schoolName}</span>
      <span className="sp-pno">- {n} -</span>
      <span>{config.grade}학년 영어 ({n}/{total})</span>
    </div>
  );

  const contentKey = useMemo(
    () => JSON.stringify([title, config, items.map((i) => [i.numberText, i.q.question, i.q.passage, i.q.choices, i.q.points, i.q.format])]),
    [title, config, items],
  );

  useLayoutEffect(() => {
    if (!fontsReady || !measureRef.current) return;
    const root = measureRef.current;
    const colCap = (sel: string) => {
      const col = root.querySelector<HTMLElement>(`${sel} .sp-col`);
      return col ? col.getBoundingClientRect().height : 0;
    };
    const firstCap = colCap(".sp-m-first");
    const nextCap = colCap(".sp-m-next");
    const heights = items.map((_, i) =>
      Array.from(root.querySelectorAll<HTMLElement>(`[data-sp-q="${i}"] > [data-sp-part]`)).map((el) => el.getBoundingClientRect().height),
    );
    const keep = parts.map((ps) => ps.map((p) => p.keepWithNext));
    const endEl = root.querySelector<HTMLElement>(".sp-m-end");
    const endH = endEl ? endEl.getBoundingClientRect().height : 40;
    const next = paginate(heights, keep, firstCap, nextCap, endH);
    setLayout(next);
    onPagesChange?.(next.pages.length);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [fontsReady, contentKey]);

  const scale = previewWidth ? Math.min(1, previewWidth / 794) : 1;

  const renderSegment = (seg: Segment, key: number) => {
    const ps = parts[seg.item];
    const passageIdx = seg.parts.filter((p) => ps[p].kind === "passage");
    return (
      <div key={key}>
        {seg.parts.map((p) => (
          <div key={p}>
            {ps[p].node({
              capTop: ps[p].kind === "passage" && p === passageIdx[0],
              capBottom: ps[p].kind === "passage" && p === passageIdx[passageIdx.length - 1],
            })}
          </div>
        ))}
        {seg.endsQuestion && <div className="sp-q-gap" />}
      </div>
    );
  };

  return (
    <>
      {/* Offscreen measurer: identical markup at real size */}
      <div ref={measureRef} className="sp-measure" aria-hidden>
        <div className="sp-page sp-first sp-m-first">{header}<div className="sp-body"><div className="sp-col" /><div className="sp-col" /></div>{footer(1, 1)}</div>
        <div className="sp-page sp-m-next">{runHeader}<div className="sp-body"><div className="sp-col" /><div className="sp-col" /></div>{footer(2, 2)}</div>
        <div style={{ width: 0 }}>
          {/* column width = (794 − 80 padding − 30 gap) / 2 */}
          <div style={{ width: 342 }}>
            {parts.map((ps, i) => (
              <div key={i} data-sp-q={i}>
                {ps.map((p, j) => <div key={j} data-sp-part={j}>{p.node({ capTop: true, capBottom: true })}</div>)}
              </div>
            ))}
            <div className="sp-m-end">{endMark}</div>
          </div>
        </div>
      </div>

      <div id={rootId} className="sp-print-root" style={hidden ? { display: "none" } : undefined}>
        {layout ? (
          <div className="sp-preview">
            {layout.pages.map((pg, pi) => (
              <div key={pi} className="sp-sheet-slot" style={{ width: 794 * scale, height: 1123 * scale }}>
                <div className={`sp-page${pi === 0 ? " sp-first" : ""}`} style={scale !== 1 ? { transform: `scale(${scale})` } : undefined} data-sp-page={pi}>
                  {pi === 0 ? header : runHeader}
                  <div className="sp-body">
                    {pg.cols.map((col, ci) => (
                      <div key={ci} className="sp-col">
                        {col.map(renderSegment)}
                        {pi === layout.endAt.page && ci === layout.endAt.side && endMark}
                      </div>
                    ))}
                  </div>
                  {footer(pi + 1, layout.pages.length)}
                </div>
              </div>
            ))}
          </div>
        ) : (
          <div className="py-16 text-center text-sm text-gray-500">시험지 배치 중…</div>
        )}
      </div>
    </>
  );
}
