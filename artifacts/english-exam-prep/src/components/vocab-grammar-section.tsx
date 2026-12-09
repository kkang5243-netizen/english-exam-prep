import { useState, type ReactNode } from "react";
import type { GrammarQuizQuestion, VocabGrammar, WordStudyItem } from "@workspace/api-client-react";
import { Button } from "@/components/ui/button";

// 영영·영한·한영 단어장, 단어 시험 3종, 유의어·반의어, 지문 문법 20문항 (학생용·교사용).

function Empty({ label, onGenerate, isGenerating }: { label: string; onGenerate?: () => void; isGenerating?: boolean }) {
  return (
    <div className="break-inside-avoid rounded-lg border border-dashed bg-gray-50 p-8 text-center space-y-3" data-testid={`empty-vocab-grammar-${label}`}>
      <p className="font-semibold text-gray-800">아직 {label}이(가) 만들어지지 않았습니다.</p>
      {onGenerate ? (
        <>
          <p className="text-sm text-gray-500">단어장의 영영 뜻·유의어·반의어와 지문 문법 20문항을 함께 만듭니다. 1~2분 정도 걸려요.</p>
          <Button type="button" onClick={onGenerate} disabled={isGenerating} className="no-print" data-testid="button-generate-vocab-grammar">
            {isGenerating ? "만드는 중..." : "영영 뜻·유의어·반의어·문법 20문제 만들기"}
          </Button>
        </>
      ) : (
        <p className="text-sm text-gray-500">{isGenerating ? "만드는 중입니다. 잠시만 기다려주세요." : "저장한 뒤 워크시트 화면에서 만들 수 있습니다."}</p>
      )}
    </div>
  );
}

function SheetHeader({ title, desc, total }: { title: string; desc: string; total?: number }) {
  return (
    <div className="border-b-2 border-gray-900 pb-2">
      <div className="flex flex-wrap items-end justify-between gap-x-4 gap-y-1">
        <h4 className="font-bold text-lg text-gray-900">{title}</h4>
        <span className="shrink-0 text-xs font-medium text-gray-600">
          이름 ________ &nbsp; 날짜 ______{total !== undefined && <> &nbsp; 점수 <b className="text-gray-900">____ / {total}</b></>}
        </span>
      </div>
      <p className="text-xs text-gray-600 mt-1">{desc}</p>
    </div>
  );
}

/** Example sentence with the study word in bold. */
function Highlighted({ text, word }: { text: string; word: string }) {
  const re = new RegExp(`(\\b${word.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}[a-z]*\\b)`, "i");
  const m = re.exec(text);
  if (!m) return <>{text}</>;
  return <>{text.slice(0, m.index)}<b className="font-semibold text-gray-900">{m[0]}</b>{text.slice(m.index + m[0].length)}</>;
}

// Same order on every render, different for each test, so the three tests don't line up.
function shuffled<T>(items: T[], seed: number): T[] {
  const out = [...items];
  let x = seed * 2654435761 % 4294967296 || 1;
  for (let i = out.length - 1; i > 0; i -= 1) {
    x = (x * 1664525 + 1013904223) % 4294967296;
    const j = x % (i + 1);
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

/** "[made] me happy" → underlined "made". */
function Marked({ text }: { text: string }) {
  const parts: ReactNode[] = [];
  text.split(/(\[[^\]]+\])/g).forEach((part, i) => {
    if (/^\[[^\]]+\]$/.test(part)) parts.push(<u key={i} className="decoration-2 underline-offset-4 font-semibold">{part.slice(1, -1)}</u>);
    else if (part) parts.push(<span key={i}>{part}</span>);
  });
  return <>{parts}</>;
}

type StudyMode = "all" | "hideWord" | "hideMeaning";

function RelationChips({ synonyms, antonyms }: { synonyms?: string[] | null; antonyms?: string[] | null }) {
  if (!synonyms?.length && !antonyms?.length) return null;
  return (
    <p className="flex flex-wrap gap-x-4 gap-y-0.5 text-[13px] leading-5">
      {!!synonyms?.length && <span><b className="mr-1 text-emerald-700">=</b><span className="font-serif text-emerald-900">{synonyms.join(", ")}</span></span>}
      {!!antonyms?.length && <span><b className="mr-1 text-rose-700">↔</b><span className="font-serif text-rose-900">{antonyms.join(", ")}</span></span>}
    </p>
  );
}

const hasRelations = (vg?: VocabGrammar | null) => !!vg?.words.some((w) => (w.synonyms?.length ?? 0) > 0 || (w.antonyms?.length ?? 0) > 0);

export function WordStudySection({ vocabGrammar, onGenerate, isGenerating, onGenerateRelations, isGeneratingRelations, printMode = false }: {
  vocabGrammar?: VocabGrammar | null;
  onGenerate?: () => void;
  isGenerating?: boolean;
  onGenerateRelations?: () => void;
  isGeneratingRelations?: boolean;
  printMode?: boolean;
}) {
  const [mode, setMode] = useState<StudyMode>("all");
  const words = vocabGrammar?.words ?? [];
  const hideWord = !printMode && mode === "hideWord";
  const hideMeaning = !printMode && mode === "hideMeaning";
  const [shown, setShown] = useState<Set<number>>(new Set());
  const toggle = (i: number) => setShown((prev) => {
    const next = new Set(prev);
    if (next.has(i)) next.delete(i); else next.add(i);
    return next;
  });
  const cover = (i: number, label: string) => (
    <button type="button" onClick={() => toggle(i)} className="h-7 w-full max-w-[150px] rounded border border-dashed border-gray-400 bg-gray-50 text-xs text-gray-500">{label}</button>
  );
  const cols = "grid grid-cols-[1.75rem_minmax(0,1fr)] gap-x-3 sm:grid-cols-[1.75rem_minmax(0,9.5rem)_minmax(0,8.5rem)_minmax(0,1fr)]";

  return (
    <div className="space-y-4" data-testid="section-word-study">
      <div className="flex flex-wrap items-end justify-between gap-3 border-b-2 border-gray-900 pb-2">
        <div>
          <h4 className="font-bold text-lg text-gray-900">단어장 <span className="ml-1 text-sm font-medium text-gray-500">{words.length}단어</span></h4>
          <p className="text-xs text-gray-500 mt-0.5">단어 · 한국어 뜻 · 영영 뜻풀이 · <span className="text-emerald-700 font-semibold">= 유의어</span> · <span className="text-rose-700 font-semibold">↔ 반의어</span> · 본문 예문</p>
        </div>
        {words.length > 0 && !printMode && (
          <div className="no-print inline-flex rounded-lg border bg-gray-50 p-1">
            {([["all", "모두 보기"], ["hideWord", "영어 가리기"], ["hideMeaning", "뜻 가리기"]] as [StudyMode, string][]).map(([key, label]) => (
              <button key={key} type="button" onClick={() => { setMode(key); setShown(new Set()); }}
                className={`rounded-md px-3 py-1.5 text-sm font-medium transition-colors ${mode === key ? "bg-primary text-white shadow-sm" : "text-gray-600 hover:text-gray-900"}`}>
                {label}
              </button>
            ))}
          </div>
        )}
      </div>
      {words.length === 0 ? (
        <Empty label="영영 뜻·유의어·반의어" onGenerate={onGenerate} isGenerating={isGenerating} />
      ) : (
        <>
          {!printMode && !hasRelations(vocabGrammar) && (
            <RelationsBanner onGenerate={onGenerateRelations} isGenerating={isGeneratingRelations} />
          )}
          {(hideWord || hideMeaning) && <p className="no-print text-sm text-gray-500">가린 칸을 누르면 정답이 보여요.</p>}
          <div className="overflow-hidden rounded-lg border border-gray-300" data-testid="list-word-study">
            <div className={`${cols} hidden bg-gray-100 px-3 py-1.5 text-[11px] font-bold text-gray-600 sm:grid`}>
              <span>#</span><span>단어</span><span>뜻</span><span>영영 뜻풀이 · 유의어/반의어 · 예문</span>
            </div>
            {words.map((w, i) => {
              const open = shown.has(i);
              return (
                <div key={i} className={`vocab-row pdf-block break-inside-avoid ${cols} items-start border-t border-gray-200 px-3 py-2 ${i % 2 ? "bg-gray-50/60" : "bg-white"}`}>
                  <span className="pt-0.5 text-sm font-bold text-primary">{i + 1}</span>
                  <div className="min-w-0">
                    {hideWord && !open ? cover(i, "영어 보기") : <p className="font-serif text-[17px] font-bold leading-6 text-gray-900">{w.word}</p>}
                    <p className="text-[11px] text-gray-500">{w.partOfSpeech}</p>
                  </div>
                  <div className="col-start-2 min-w-0 sm:col-start-3">
                    {hideMeaning && !open ? cover(i, "뜻 보기") : <p className="text-sm font-semibold leading-6 text-gray-900">{w.meaning}</p>}
                  </div>
                  <div className="col-start-2 min-w-0 space-y-0.5 sm:col-start-4">
                    <p className="font-serif text-sm leading-5 text-gray-900">{w.englishDefinition}</p>
                    <RelationChips synonyms={w.synonyms} antonyms={w.antonyms} />
                    {w.example && <p className="font-serif text-[13px] leading-5 text-gray-500"><Highlighted text={w.example} word={w.word} /></p>}
                  </div>
                </div>
              );
            })}
          </div>
        </>
      )}
    </div>
  );
}

function BlankRow({ index, prompt, serif }: { index: number; prompt: string; serif?: boolean }) {
  return (
    <div className="vocab-row break-inside-avoid pdf-block grid grid-cols-[1.75rem_minmax(0,1fr)_minmax(7rem,0.55fr)] items-end gap-2 border-b border-dotted border-gray-300 pb-1.5">
      <span className="text-sm font-bold text-gray-700">{index + 1}.</span>
      <span className={`text-[15px] leading-6 text-gray-900 ${serif ? "font-serif" : "font-medium"}`}>{prompt}</span>
      <span className="h-6 border-b-2 border-gray-500" />
    </div>
  );
}

export type WordTestKind = "ee" | "ek" | "ke";

export function WordTestsSection({ vocabGrammar, onGenerate, isGenerating, only }: {
  vocabGrammar?: VocabGrammar | null;
  onGenerate?: () => void;
  isGenerating?: boolean;
  only?: WordTestKind | "ek+ke";
}) {
  const words = vocabGrammar?.words ?? [];
  if (words.length === 0) return <Empty label="단어 시험지" onGenerate={onGenerate} isGenerating={isGenerating} />;
  const show = (k: WordTestKind) => !only || only === k || (only === "ek+ke" && k !== "ee");
  const bank = [...words].map((w) => w.word).sort((a, b) => a.localeCompare(b));
  return (
    <div className="space-y-10" data-testid="section-word-tests">
      {show("ee") && (
        <section className="space-y-3">
          <SheetHeader title="단어 시험 A · 영영" desc="영어 뜻풀이를 읽고 알맞은 단어를 <보기>에서 골라 쓰세요." total={words.length} />
          <BankBox items={bank} />
          <div className="grid grid-cols-1 gap-y-2.5">
            {shuffled(words, 11).map((w, i) => <BlankRow key={i} index={i} prompt={w.englishDefinition} serif />)}
          </div>
        </section>
      )}
      {show("ek") && (
        <section className="space-y-3">
          <SheetHeader title="단어 시험 B · 영한" desc="영어 단어를 보고 한국어 뜻을 쓰세요." total={words.length} />
          <div className="grid grid-cols-1 gap-x-8 gap-y-2.5 md:grid-cols-2 print:grid-cols-2">
            {shuffled(words, 23).map((w, i) => <BlankRow key={i} index={i} prompt={w.word} serif />)}
          </div>
        </section>
      )}
      {show("ke") && (
        <section className="space-y-3">
          <SheetHeader title="단어 시험 C · 한영" desc="한국어 뜻을 보고 알맞은 영어 단어를 쓰세요." total={words.length} />
          <div className="grid grid-cols-1 gap-x-8 gap-y-2.5 md:grid-cols-2 print:grid-cols-2">
            {shuffled(words, 37).map((w, i) => <BlankRow key={i} index={i} prompt={w.meaning} />)}
          </div>
        </section>
      )}
    </div>
  );
}

function AnswerList({ title, rows }: { title: string; rows: [string, string][] }) {
  return (
    <div className="space-y-2">
      <h4 className="font-semibold text-gray-800">{title}</h4>
      <div className="grid grid-cols-1 gap-x-6 gap-y-1.5 md:grid-cols-2">
        {rows.map(([q, a], i) => (
          <div key={i} className="vocab-row break-inside-avoid pdf-block grid grid-cols-[2rem_minmax(0,1.4fr)_minmax(0,1fr)] gap-2 rounded border bg-blue-50 px-3 py-1.5 text-sm">
            <span className="font-bold text-gray-700">{i + 1}.</span>
            <span className="text-gray-800">{q}</span>
            <span className="font-semibold text-primary">{a}</span>
          </div>
        ))}
      </div>
    </div>
  );
}

export function WordTestAnswers({ words }: { words: WordStudyItem[] }) {
  if (!words.length) return null;
  const ee = shuffled(words, 11);
  const ek = shuffled(words, 23);
  const ke = shuffled(words, 37);
  const syn = shuffled(pickItems(words, "synonyms"), 41);
  const ant = shuffled(pickItems(words, "antonyms"), 53);
  const sent = shuffled(sentenceItems(words), 67);
  return (
    <div className="space-y-5" data-testid="section-word-test-answers">
      <h3 className="font-bold text-lg text-gray-800 border-b pb-2">단어 시험지 정답</h3>
      <AnswerList title="A · 영영" rows={ee.map((w) => [w.englishDefinition, w.word])} />
      <AnswerList title="B · 영한" rows={ek.map((w) => [w.word, w.meaning])} />
      <AnswerList title="C · 한영" rows={ke.map((w) => [w.meaning, w.word])} />
      {syn.length > 0 && <AnswerList title="D · 유의어" rows={syn.map((x) => [x.word, x.target])} />}
      {ant.length > 0 && <AnswerList title="E · 반의어" rows={ant.map((x) => [x.word, x.target])} />}
      {sent.length > 0 && <AnswerList title="F · 본문 문장 바꿔 쓰기 (모두 정답 인정)" rows={sent.map((x) => [x.word, x.answers.join(" / ")])} />}
    </div>
  );
}

function QuizQuestion({ q }: { q: GrammarQuizQuestion }) {
  return (
    <div className="exam-question pdf-block break-inside-avoid space-y-3">
      <div className="question-prompt flex gap-3">
        <span className="w-7 shrink-0 font-bold text-lg leading-tight">{q.number}.</span>
        <p className="flex-1 text-base font-medium leading-relaxed">{q.question}</p>
      </div>
      {q.sentence && (
        <div className="ml-10 whitespace-pre-wrap rounded border border-gray-300 bg-gray-50 px-4 py-3 font-serif text-base leading-relaxed text-gray-900">
          <Marked text={q.sentence} />
        </div>
      )}
      {q.type === "multiple_choice" && q.choices ? (
        <div className="ml-10 space-y-1.5">
          {q.choices.map((c, i) => <p key={i} className="font-serif text-base leading-relaxed text-gray-900"><Marked text={c} /></p>)}
        </div>
      ) : (
        <div className="ml-10 rounded border border-gray-300 bg-gray-50/50">
          <div className="h-9 border-b border-gray-300" />
          <div className="h-9" />
        </div>
      )}
    </div>
  );
}

export function GrammarQuizSection({ vocabGrammar, onGenerate, isGenerating }: {
  vocabGrammar?: VocabGrammar | null;
  onGenerate?: () => void;
  isGenerating?: boolean;
}) {
  const quiz = vocabGrammar?.grammarQuiz ?? [];
  return (
    <div className="space-y-6" data-testid="section-grammar-quiz">
      <div className="border-b-2 border-gray-900 pb-3">
        <div className="flex items-end justify-between gap-4">
          <h4 className="font-bold text-xl text-gray-900">지문 문법 20문제</h4>
          {quiz.length > 0 && <span className="shrink-0 text-sm font-semibold text-gray-700">점수: ______ / {quiz.length}</span>}
        </div>
        <p className="text-sm text-gray-600 mt-1">본문 문장의 구조를 구별하고, 배운 문법을 적용해서 풀어 보세요. 1~14번 객관식, 15~20번 서술형.</p>
        {quiz.length > 0 && (
          <p className="mt-2 text-xs text-gray-500">출제 범위: {[...new Set(quiz.map((q) => q.skill))].join(" · ")}</p>
        )}
      </div>
      {quiz.length === 0 ? (
        <Empty label="지문 문법 20문제" onGenerate={onGenerate} isGenerating={isGenerating} />
      ) : (
        <div className="space-y-8">{quiz.map((q) => <QuizQuestion key={q.number} q={q} />)}</div>
      )}
    </div>
  );
}

export function GrammarQuizAnswers({ quiz }: { quiz: GrammarQuizQuestion[] }) {
  if (!quiz.length) return null;
  const mc = quiz.filter((q) => q.type === "multiple_choice");
  return (
    <div className="space-y-4" data-testid="section-grammar-quiz-answers">
      <h3 className="font-bold text-lg text-gray-800 border-b pb-2">지문 문법 20문제 정답 및 해설</h3>
      <div className="grid grid-cols-4 gap-3 sm:grid-cols-7">
        {mc.map((q) => (
          <div key={q.number} className="flex items-center gap-2 rounded-md border border-blue-100 bg-blue-50 px-3 py-2">
            <span className="w-6 text-sm font-bold text-gray-700">{q.number}.</span>
            <span className="text-base font-black text-primary">{q.answer.trim().charAt(0)}</span>
          </div>
        ))}
      </div>
      <div className="space-y-4">
        {quiz.map((q) => (
          <div key={q.number} className="pdf-block break-inside-avoid rounded-lg border bg-white p-4 shadow-sm">
            <div className="mb-2 flex gap-3">
              <span className="w-7 shrink-0 font-bold">{q.number}.</span>
              <p className="flex-1 font-medium text-gray-800">{q.question}<span className="ml-2 rounded bg-gray-100 px-1.5 py-0.5 text-[11px] font-bold text-gray-600">{q.skill}</span></p>
            </div>
            <div className="space-y-1 pl-10">
              <p className="text-sm"><span className="mr-1 font-bold text-primary">정답:</span><span className="font-semibold font-serif">{q.answer}</span></p>
              <p className="text-sm text-gray-600">{q.explanation}</p>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

/* ---------- 19. 유의어·반의어 ---------- */

function RelationsBanner({ onGenerate, isGenerating }: { onGenerate?: () => void; isGenerating?: boolean }) {
  return (
    <div className="no-print flex flex-wrap items-center justify-between gap-3 rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3" data-testid="banner-word-relations">
      <p className="text-sm text-emerald-900">
        {isGenerating ? "유의어·반의어를 만드는 중이에요. 30초~1분 정도 걸려요." : "이 단어장에는 아직 유의어·반의어가 없어요. 단어마다 비슷한 말과 반대말을 추가할 수 있어요."}
      </p>
      {onGenerate && (
        <Button type="button" size="sm" onClick={onGenerate} disabled={isGenerating} data-testid="button-generate-word-relations">
          {isGenerating ? "만드는 중..." : "유의어·반의어 추가하기"}
        </Button>
      )}
    </div>
  );
}

type RelItem = { word: string; meaning: string; target: string; all: string[] };

// One answer per word, never the same answer twice, so the <보기> has no ambiguity.
function pickItems(words: WordStudyItem[], kind: "synonyms" | "antonyms"): RelItem[] {
  const used = new Set<string>();
  const out: RelItem[] = [];
  for (const w of words) {
    const list = (w[kind] ?? []).filter(Boolean);
    const target = list.find((x) => !used.has(x.toLowerCase()));
    if (!target) continue;
    used.add(target.toLowerCase());
    out.push({ word: w.word, meaning: w.meaning, target, all: list });
  }
  return out;
}

function escapeRe(v: string) { return v.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"); }

// Passage sentences with the word marked, for "바꿔 쓰기".
function sentenceItems(words: WordStudyItem[]) {
  const out: { word: string; sentence: string; answers: string[] }[] = [];
  for (const w of words) {
    if (!w.synonyms?.length || !w.example) continue;
    const re = new RegExp(`\\b(${escapeRe(w.word)})\\b`, "i");
    if (!re.test(w.example)) continue;
    out.push({ word: w.word, sentence: w.example.replace(re, "[$1]"), answers: w.synonyms });
    if (out.length >= 10) break;
  }
  return out;
}

type RelMode = "all" | "hideSyn" | "hideAnt";
export type RelationsPart = "study" | "syn" | "ant" | "sentence" | "tests";

function RelationsStudy({ words, printMode }: { words: WordStudyItem[]; printMode?: boolean }) {
  const [mode, setMode] = useState<RelMode>("all");
  const [shown, setShown] = useState<Set<string>>(new Set());
  const hideSyn = !printMode && mode === "hideSyn";
  const hideAnt = !printMode && mode === "hideAnt";
  const toggle = (k: string) => setShown((prev) => { const n = new Set(prev); if (n.has(k)) n.delete(k); else n.add(k); return n; });
  const cell = (key: string, items: string[] | null | undefined, hidden: boolean, tone: string) => {
    if (!items || !items.length) return <span className="text-gray-300">–</span>;
    if (hidden && !shown.has(key)) {
      return <button type="button" onClick={() => toggle(key)} className="h-6 w-full max-w-[130px] rounded border border-dashed border-gray-400 bg-gray-50 text-xs text-gray-500">보기</button>;
    }
    return <span className={`font-serif ${tone}`}>{items.join(", ")}</span>;
  };
  const cols = "grid grid-cols-[1.5rem_minmax(0,1.1fr)_minmax(0,0.9fr)_minmax(0,1.3fr)_minmax(0,1fr)] gap-x-3";
  return (
    <section className="space-y-3">
      <div className="flex flex-wrap items-end justify-between gap-3 border-b-2 border-gray-900 pb-2">
        <div>
          <h4 className="font-bold text-lg text-gray-900">유의어·반의어 단어장 <span className="ml-1 text-sm font-medium text-gray-500">{words.length}단어</span></h4>
          <p className="text-xs text-gray-500 mt-0.5">본문에서 쓰인 뜻 기준이에요. 비슷한 말(=)과 반대말(↔)을 묶어서 외워요.</p>
        </div>
        {!printMode && (
          <div className="no-print inline-flex rounded-lg border bg-gray-50 p-1">
            {([["all", "모두 보기"], ["hideSyn", "유의어 가리기"], ["hideAnt", "반의어 가리기"]] as [RelMode, string][]).map(([key, label]) => (
              <button key={key} type="button" onClick={() => { setMode(key); setShown(new Set()); }}
                className={`rounded-md px-3 py-1.5 text-sm font-medium transition-colors ${mode === key ? "bg-primary text-white shadow-sm" : "text-gray-600 hover:text-gray-900"}`}>
                {label}
              </button>
            ))}
          </div>
        )}
      </div>
      {(hideSyn || hideAnt) && <p className="no-print text-sm text-gray-500">가린 칸을 누르면 정답이 보여요.</p>}
      <div className="overflow-x-auto rounded-lg border border-gray-300">
        <div className="min-w-[560px]">
          <div className={`${cols} bg-gray-100 px-3 py-1.5 text-[11px] font-bold text-gray-600`}>
            <span>#</span><span>단어</span><span>뜻</span><span className="text-emerald-700">= 유의어</span><span className="text-rose-700">↔ 반의어</span>
          </div>
          {words.map((w, i) => (
            <div key={i} className={`vocab-row pdf-block break-inside-avoid ${cols} items-center border-t border-gray-200 px-3 py-1.5 text-sm ${i % 2 ? "bg-gray-50/60" : "bg-white"}`}>
              <span className="font-bold text-primary">{i + 1}</span>
              <span className="font-serif text-[15px] font-bold text-gray-900">{w.word}<span className="ml-1.5 font-sans text-[10px] font-normal text-gray-500">{w.partOfSpeech}</span></span>
              <span className="text-gray-800">{w.meaning}</span>
              {cell(`s${i}`, w.synonyms, hideSyn, "text-emerald-800")}
              {cell(`a${i}`, w.antonyms, hideAnt, "text-rose-800")}
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

function BankBox({ items }: { items: string[] }) {
  return (
    <div className="pdf-block break-inside-avoid rounded-md border-2 border-gray-300 bg-gray-50 px-3 py-2">
      <span className="mr-2 text-xs font-bold text-gray-500">보기</span>
      <span className="font-serif text-sm leading-7 text-gray-800">{[...items].sort((a, b) => a.localeCompare(b)).join("   ·   ")}</span>
    </div>
  );
}

function RelationRow({ index, word, meaning, sign }: { index: number; word: string; meaning: string; sign: string }) {
  return (
    <div className="vocab-row break-inside-avoid pdf-block grid grid-cols-[1.75rem_minmax(0,1.3fr)_1.25rem_minmax(6rem,1fr)] items-end gap-2 border-b border-dotted border-gray-300 pb-1.5">
      <span className="text-sm font-bold text-gray-700">{index + 1}.</span>
      <span className="text-[15px] leading-6 text-gray-900"><span className="font-serif font-bold">{word}</span> <span className="text-xs text-gray-500">{meaning}</span></span>
      <span className="text-center font-bold text-gray-500">{sign}</span>
      <span className="h-6 border-b-2 border-gray-500" />
    </div>
  );
}

export function WordRelationsSection({ vocabGrammar, onGenerate, isGenerating, onGenerateRelations, isGeneratingRelations, only }: {
  vocabGrammar?: VocabGrammar | null;
  onGenerate?: () => void;
  isGenerating?: boolean;
  onGenerateRelations?: () => void;
  isGeneratingRelations?: boolean;
  only?: RelationsPart;
}) {
  const words = vocabGrammar?.words ?? [];
  if (!words.length) return <Empty label="유의어·반의어" onGenerate={onGenerate} isGenerating={isGenerating} />;
  if (!hasRelations(vocabGrammar)) {
    return (
      <div className="space-y-4" data-testid="section-word-relations">
        <h4 className="font-bold text-lg text-gray-900 border-b-2 border-gray-900 pb-2">유의어·반의어</h4>
        <RelationsBanner onGenerate={onGenerateRelations} isGenerating={isGeneratingRelations} />
      </div>
    );
  }
  const show = (k: "study" | "syn" | "ant" | "sentence") => !only || only === k || (only === "tests" && k !== "study");
  const syn = shuffled(pickItems(words, "synonyms"), 41);
  const ant = shuffled(pickItems(words, "antonyms"), 53);
  const sent = shuffled(sentenceItems(words), 67);
  return (
    <div className="space-y-10" data-testid="section-word-relations">
      {show("study") && <RelationsStudy words={words} printMode={!!only} />}
      {show("syn") && syn.length > 0 && (
        <section className="space-y-3">
          <SheetHeader title="단어 시험 D · 유의어" desc="단어와 뜻이 비슷한 말을 <보기>에서 골라 쓰세요." total={syn.length} />
          <BankBox items={syn.map((x) => x.target)} />
          <div className="grid grid-cols-1 gap-x-8 gap-y-2.5 md:grid-cols-2 print:grid-cols-2">
            {syn.map((x, i) => <RelationRow key={i} index={i} word={x.word} meaning={x.meaning} sign="=" />)}
          </div>
        </section>
      )}
      {show("ant") && ant.length > 0 && (
        <section className="space-y-3">
          <SheetHeader title="단어 시험 E · 반의어" desc="단어와 뜻이 반대인 말을 <보기>에서 골라 쓰세요." total={ant.length} />
          <BankBox items={ant.map((x) => x.target)} />
          <div className="grid grid-cols-1 gap-x-8 gap-y-2.5 md:grid-cols-2 print:grid-cols-2">
            {ant.map((x, i) => <RelationRow key={i} index={i} word={x.word} meaning={x.meaning} sign="↔" />)}
          </div>
        </section>
      )}
      {show("sentence") && sent.length > 0 && (
        <section className="space-y-3">
          <SheetHeader title="단어 시험 F · 본문 문장 바꿔 쓰기" desc="밑줄 친 단어와 바꿔 써도 뜻이 같은 단어를 쓰세요." total={sent.length} />
          <div className="space-y-2.5">
            {sent.map((x, i) => (
              <div key={i} className="pdf-block break-inside-avoid grid grid-cols-[1.75rem_minmax(0,1fr)_minmax(8rem,0.35fr)] items-end gap-2 border-b border-dotted border-gray-300 pb-1.5">
                <span className="text-sm font-bold text-gray-700">{i + 1}.</span>
                <span className="font-serif text-[15px] leading-6 text-gray-900"><Marked text={x.sentence} /></span>
                <span className="flex items-end gap-1.5 text-sm text-gray-500"><span>=</span><span className="h-6 flex-1 border-b-2 border-gray-500" /></span>
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}

/* ---------- 단어 시험지 (A 영영 · B 영한 · C 한영 · D 유의어 · E 반의어 · F 바꿔 쓰기) ---------- */

export type WordSheetPart = "ee" | "ek+ke" | "rel";

export function WordTestSheet({ vocabGrammar, onGenerate, isGenerating, onGenerateRelations, isGeneratingRelations, part }: {
  vocabGrammar?: VocabGrammar | null;
  onGenerate?: () => void;
  isGenerating?: boolean;
  onGenerateRelations?: () => void;
  isGeneratingRelations?: boolean;
  part?: WordSheetPart;
}) {
  const words = vocabGrammar?.words ?? [];
  if (!words.length) return <Empty label="단어 시험지" onGenerate={onGenerate} isGenerating={isGenerating} />;
  const rel = hasRelations(vocabGrammar);
  return (
    <div className="space-y-10" data-testid="section-word-sheet">
      {!part && <p className="no-print text-sm text-gray-500">A 영영 · B 영한 · C 한영{rel ? " · D 유의어 · E 반의어 · F 본문 문장 바꿔 쓰기" : ""}. 정답은 11번 정답지에 있어요.</p>}
      {(!part || part === "ee") && <WordTestsSection vocabGrammar={vocabGrammar} only="ee" />}
      {(!part || part === "ek+ke") && <WordTestsSection vocabGrammar={vocabGrammar} only="ek+ke" />}
      {(!part || part === "rel") && (rel
        ? <WordRelationsSection vocabGrammar={vocabGrammar} only="tests" />
        : !part && <RelationsBanner onGenerate={onGenerateRelations} isGenerating={isGeneratingRelations} />)}
    </div>
  );
}
