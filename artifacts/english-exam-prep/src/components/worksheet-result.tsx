import { useRef, useState } from "react";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { ChunkItem, GrammarPoint, Question, VocabularyItem, SyntaxItem, ReadingWorkbook, EssayWorkbook, VocabGrammar } from "@workspace/api-client-react";
import { AudioSection } from "@/components/audio-section";
import { VocabularySection, VocabularyTest, VocabularyAnswers } from "@/components/vocabulary-section";
import { SyntaxSection } from "@/components/syntax-section";
import { SyntaxPracticeSection } from "@/components/syntax-practice-section";
import { SyntaxLabeledSection } from "@/components/syntax-labeled-section";
import { getDisplayChunks } from "@/lib/writing-practice";
import { WordStudySection, WordTestSheet, WordTestAnswers, GrammarQuizSection, GrammarQuizAnswers } from "@/components/vocab-grammar-section";

export interface PrintSections {
  passage: boolean;
  chunking: boolean;
  vocabulary: boolean;
  grammar: boolean;
  chunkingPractice: boolean;
  syntax: boolean;
  syntaxLabeled?: boolean;
  syntaxPractice: boolean;
  reading: boolean;
  discussion: boolean;
  writing: boolean;
  exam: boolean;
  audio: boolean;
  answers: boolean;
  writingAnswers: boolean;
  essay: boolean;
  essayAnswers: boolean;
  wordStudy?: boolean;
  wordTests?: boolean;
  grammarQuiz?: boolean;
  wordRelations?: boolean;
}

interface WorksheetResultProps {
  worksheetId: number;
  title: string;
  passage: string;
  chunking: ChunkItem[];
  grammar: GrammarPoint[];
  vocabulary?: VocabularyItem[];
  syntax?: SyntaxItem[];
  readingWorkbook?: ReadingWorkbook | null;
  onGenerateWorkbook?: () => void;
  isGeneratingWorkbook?: boolean;
  essayWorkbook?: EssayWorkbook | null;
  onGenerateEssay?: () => void;
  isGeneratingEssay?: boolean;
  questions: Question[];
  vocabGrammar?: VocabGrammar | null;
  onGenerateVocabGrammar?: () => void;
  isGeneratingVocabGrammar?: boolean;
  onGenerateWordRelations?: () => void;
  isGeneratingWordRelations?: boolean;
  onMakeHardExam?: () => void;
  isMakingHardExam?: boolean;
  onGenerateStudy?: () => void;
  isGeneratingStudy?: boolean;
  onAddSyntaxForms?: () => void;
  isAddingSyntaxForms?: boolean;
  onAddSyntaxStudy?: () => void;
  isAddingSyntaxStudy?: boolean;
  printTarget?: "worksheet" | "answers";
  printSections?: PrintSections;
}

const chunkColors = [
  "bg-blue-100 text-blue-800 border-blue-200",
  "bg-green-100 text-green-800 border-green-200",
  "bg-purple-100 text-purple-800 border-purple-200",
  "bg-orange-100 text-orange-800 border-orange-200",
  "bg-pink-100 text-pink-800 border-pink-200",
];

function ChunkingSection({
  title,
  passage,
  chunking,
  practiceOnly = false,
  initialMode = "practice",
  answerOnly = false,
}: {
  title: string;
  passage: string;
  chunking: ChunkItem[];
  practiceOnly?: boolean;
  initialMode?: "practice" | "answer";
  answerOnly?: boolean;
}) {
  const [mode, setMode] = useState<"practice" | "answer">(initialMode);
  const showAnswers = answerOnly || (!practiceOnly && mode === "answer");

  return (
    <div className="space-y-8">
      {!practiceOnly && !answerOnly && (
        <div className="flex items-center justify-between gap-4 border-b pb-3">
          <div>
            <h4 className="font-bold text-xl text-gray-900">끊어읽기 및 해석</h4>
            <p className="text-sm text-gray-500 mt-1">한국어 해석을 보고 영어 청크를 완성해 보세요.</p>
          </div>
          <div className="inline-flex rounded-lg border bg-gray-50 p-1 shrink-0">
            <button
              type="button"
              onClick={() => setMode("practice")}
              className={`rounded-md px-3 py-1.5 text-sm font-medium transition-colors ${
                mode === "practice" ? "bg-primary text-white shadow-sm" : "text-gray-600 hover:text-gray-900"
              }`}
            >
              빈칸 연습
            </button>
            <button
              type="button"
              onClick={() => setMode("answer")}
              className={`rounded-md px-3 py-1.5 text-sm font-medium transition-colors ${
                mode === "answer" ? "bg-primary text-white shadow-sm" : "text-gray-600 hover:text-gray-900"
              }`}
            >
              원문 보기
            </button>
          </div>
        </div>
      )}

      {showAnswers && !answerOnly && (
        <div className="bg-gray-50 p-6 rounded-lg border">
          <h4 className="font-semibold text-gray-700 mb-3">원문</h4>
          <p className="text-gray-800 leading-relaxed font-serif whitespace-pre-wrap">{passage}</p>
        </div>
      )}

      <div className="space-y-6">
        {practiceOnly && (
          <div className="border-b-2 border-gray-900 pb-3">
            <h4 className="font-bold text-xl text-gray-900">끊어읽기 빈칸 연습</h4>
            <p className="text-sm text-gray-600 mt-1">한국어 해석을 참고하여 알맞은 영어 표현을 써 보세요.</p>
          </div>
        )}
        {chunking.map((item, index) => {
          const displayChunks = getDisplayChunks(item.chunks);
          return (
          <div key={index} className="break-inside-avoid space-y-3 p-4 rounded-lg">
            <div className="flex items-start gap-4">
              <div className="shrink-0 w-8 h-8 rounded-full bg-primary/10 text-primary flex items-center justify-center font-bold text-sm print-number">
                {index + 1}
              </div>
              <div className="flex-1 space-y-2">
                <div className="flex flex-wrap gap-x-2 gap-y-3 leading-loose text-lg font-serif">
                  {displayChunks.map((chunk, i) => (
                    <span key={i} className="inline-flex items-end gap-2">
                      {i > 0 && <span className="pb-1 text-gray-400 font-sans">/</span>}
                      {showAnswers ? (
                        <span className={`px-2 py-0.5 rounded border ${chunkColors[i % chunkColors.length]}`}>
                          {chunk}
                        </span>
                      ) : (
                        <span
                          className={`inline-flex h-9 items-center rounded border px-2 ${chunkColors[i % chunkColors.length]}`}
                          style={{ width: `${Math.min(420, Math.max(110, chunk.trim().length * 13 + 44))}px` }}
                          aria-label={`${i + 1}번째 영어 청크 빈칸`}
                        >
                          <span className="font-serif text-lg font-bold">
                            {chunk.match(/[A-Za-z]/)?.[0] ?? ""}
                          </span>
                        </span>
                      )}
                    </span>
                  ))}
                </div>
                <p className="text-gray-700 text-sm mt-3">
                  <span className="font-semibold text-gray-500 mr-2">해석</span>
                  {item.korean}
                </p>
              </div>
            </div>
          </div>
          );
        })}
      </div>
    </div>
  );
}

function GrammarSection({ grammar }: { grammar: GrammarPoint[] }) {
  return (
    <div className="space-y-6">
      <h4 className="font-bold text-xl text-gray-900 border-b pb-2">핵심 문법 정리</h4>
      <div className="grid gap-6 md:grid-cols-2 print:grid-cols-2">
        {grammar.map((point, index) => (
          <Card key={index} className="break-inside-avoid border-t-4 border-t-primary shadow-sm h-full">
            <CardHeader className="pb-3">
              <CardTitle className="text-lg text-primary">{point.title}</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="bg-gray-50 p-3 rounded text-sm text-gray-700 leading-relaxed">
                {point.explanation}
              </div>
              <div className="space-y-2">
                <h5 className="text-xs font-semibold text-gray-500 uppercase tracking-wider">예문</h5>
                <ul className="space-y-2">
                  {point.examples.map((example, i) => (
                    <li key={i} className="text-sm font-serif flex items-start gap-2">
                      <span className="text-primary mt-0.5">•</span>
                      <span>{example}</span>
                    </li>
                  ))}
                </ul>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>
    </div>
  );
}

function PassageSection({ title, passage }: { title: string; passage: string }) {
  return (
    <div className="space-y-6">
      <div className="border-b-2 border-gray-900 pb-4">
        <h2 className="text-2xl font-bold text-gray-900">{title}</h2>
        <p className="mt-1 text-sm text-gray-600">원문 지문</p>
      </div>
      <div className="rounded-lg border bg-white p-6">
        <p className="whitespace-pre-wrap font-serif text-[15px] leading-8 text-gray-900">{passage}</p>
      </div>
    </div>
  );
}

/** Question text: keeps line breaks, "[word]" → underlined. */
function ExamText({ text }: { text: string }) {
  return (
    <>
      {text.split(/(\[[^\]\n]{1,80}\])/g).map((part, i) =>
        /^\[[^\]\n]+\]$/.test(part)
          ? <u key={i} className="decoration-2 underline-offset-4 font-semibold">{part.slice(1, -1)}</u>
          : <span key={i}>{part}</span>)}
    </>
  );
}

function ExamSection({ title, questions, vocabulary = [], showAnswers = false, onMakeHard, isMakingHard = false }: { title: string; questions: Question[]; vocabulary?: VocabularyItem[]; showAnswers?: boolean; onMakeHard?: () => void; isMakingHard?: boolean }) {
  const isHard = questions.length > 0 && questions.every((q) => q.level === "최상");
  const multipleChoice = questions.filter((q) => q.type === "multiple_choice");
  const shortAnswer = questions.filter((q) => q.type === "short_answer");

  return (
    <div className="space-y-12">
      {(onMakeHard || isMakingHard) && (
        <div className={`no-print flex flex-wrap items-center justify-between gap-3 rounded-lg border px-4 py-3 ${isHard ? "border-gray-200 bg-gray-50" : "border-rose-200 bg-rose-50"}`} data-testid="banner-hard-exam">
          <p className={`text-sm ${isHard ? "text-gray-700" : "text-rose-900"}`}>
            {isMakingHard ? "최상 난이도 시험지를 만드는 중이에요. 2~4분 정도 걸려요."
              : isHard ? "이 시험지는 최상 난이도예요. 다른 문제로 바꾸고 싶으면 다시 만들 수 있어요."
              : "이 시험지는 기본 난이도예요. 빈칸 추론·함축 의미·어법 개수·순서·요약문 등 최상 난이도 25문항으로 바꿀 수 있어요."}
          </p>
          {onMakeHard && (
            <Button size="sm" variant={isHard ? "outline" : "default"} onClick={onMakeHard} disabled={isMakingHard} data-testid="button-hard-exam">
              {isMakingHard ? "만드는 중..." : isHard ? "새 문제로 다시 만들기" : "최상 난이도로 바꾸기"}
            </Button>
          )}
        </div>
      )}
      <div className="mb-8 exam-header">
        <div className="border-2 border-black">
          <div className="text-center space-y-1 py-5 px-4 border-b-2 border-black">
            <p className="text-xs font-bold tracking-widest uppercase text-gray-600">제니스영어</p>
            <h2 className="text-3xl font-black text-black">{title} 실전 평가</h2>
            <p className="text-sm text-gray-600">중학교 2학년 영어{isHard ? " · 난이도 최상" : ""}</p>
          </div>
          <div className="grid grid-cols-3 divide-x-2 divide-black text-sm font-semibold text-gray-800">
            <div className="flex items-center gap-2 px-4 py-2.5">
              <span className="shrink-0">이름</span>
              <span className="flex-1">&nbsp;</span>
            </div>
            <div className="flex items-center gap-2 px-4 py-2.5">
              <span className="shrink-0">날짜</span>
              <span className="flex-1">&nbsp;</span>
            </div>
            <div className="flex items-center gap-2 px-4 py-2.5">
              <span className="shrink-0">점수</span>
              <span className="flex-1 text-right text-gray-400">/ 100</span>
            </div>
          </div>
        </div>
      </div>

      {vocabulary.length > 0 && <VocabularyTest vocabulary={vocabulary} />}

      {multipleChoice.length > 0 && (
        <div className="space-y-8">
          <div className="flex items-center gap-2">
            <Badge variant="outline" className="text-base font-bold px-3 py-1 border-gray-400 bg-gray-50">
              객관식
            </Badge>
            <span className="text-gray-500 text-sm font-medium">({multipleChoice.length}문항)</span>
          </div>
          <div className="grid gap-8">
            {multipleChoice.map((q) => (
              <div key={q.number} className="exam-question break-inside-avoid space-y-4">
                <div className="question-prompt flex gap-3">
                  <span className="font-bold text-lg leading-tight w-6">{q.number}.</span>
                  <p className="text-lg leading-relaxed flex-1 font-medium whitespace-pre-line"><ExamText text={q.question} /></p>
                </div>
                {q.choices && (
                  <div className="pl-9 space-y-2">
                    {q.choices.map((choice, i) => {
                      const circled = ["①", "②", "③", "④", "⑤"];
                      return (
                        <div key={i} className="question-choice flex gap-2 text-base">
                          <span className="w-6 shrink-0">{circled[i]}</span>
                          <span><ExamText text={choice.replace(/^[①②③④⑤]\s*/, "")} /></span>
                        </div>
                      );
                    })}
                  </div>
                )}
                {showAnswers && (
                  <div className="pl-9 mt-2 text-sm bg-blue-50 p-3 rounded-md border border-blue-100 answer-box">
                    <span className="font-bold text-primary mr-2">정답: {q.answer}</span>
                    <span className="text-gray-600">{q.explanation}</span>
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      {shortAnswer.length > 0 && (
        <div className="space-y-8 mt-12 pt-8 border-t border-dashed border-gray-300">
          <div className="flex items-center gap-2">
            <Badge variant="outline" className="text-base font-bold px-3 py-1 border-gray-400 bg-gray-50">
              서술형
            </Badge>
            <span className="text-gray-500 text-sm font-medium">({shortAnswer.length}문항)</span>
          </div>
          <div className="grid gap-12">
            {shortAnswer.map((q) => (
              <div key={q.number} className="exam-question break-inside-avoid space-y-6">
                <div className="question-prompt flex gap-3">
                  <span className="font-bold text-lg leading-tight w-6">{q.number}.</span>
                  <p className="text-lg leading-relaxed flex-1 font-medium whitespace-pre-line"><ExamText text={q.question} /></p>
                </div>
                <div className="answer-writing-area pl-9 space-y-3 writing-lines">
                  <div className="border border-gray-300 rounded bg-gray-50/50 break-inside-avoid">
                    <div className="h-8 border-b border-gray-300" />
                    <div className="h-8" />
                  </div>
                  <div className="border border-gray-300 rounded bg-gray-50/50 break-inside-avoid">
                    <div className="h-8 border-b border-gray-300" />
                    <div className="h-8" />
                  </div>
                </div>
                {showAnswers && (
                  <div className="pl-9 text-sm bg-blue-50 p-3 rounded-md border border-blue-100 answer-box">
                    <span className="font-bold text-primary mr-2">모범 답안: {q.answer}</span>
                    <div className="mt-1 text-gray-600">{q.explanation}</div>
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

function ListeningPrintSection({ passage, chunking }: { passage: string; chunking: ChunkItem[] }) {
  const sentences = chunking.length > 0
    ? chunking.map((item) => ({ text: item.sentence, korean: item.korean }))
    : passage.replace(/\n+/g, " ").split(/(?<=[.!?])\s+/).filter(Boolean).map((text) => ({ text, korean: "" }));

  return (
    <section className="space-y-4">
      <div>
        <h3 className="font-bold text-lg text-gray-800 border-b pb-2">본문 듣기 대본</h3>
        <p className="mt-2 text-sm text-gray-600">음성은 듣기 탭에서 재생하거나 MP3로 별도 다운로드할 수 있습니다.</p>
      </div>
      <div className="space-y-4">
        {sentences.map(({ text, korean }, index) => (
          <div key={index} className="pdf-block break-inside-avoid rounded-lg border p-4">
            <div className="flex gap-3">
              <span className="shrink-0 font-bold text-gray-700">{index + 1}.</span>
              <div className="min-w-0 flex-1 space-y-2">
                <p lang="en" className="text-base leading-relaxed text-gray-900">{text}</p>
                {korean && <p className="text-sm text-gray-700">{korean}</p>}
              </div>
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}

function AnswerKeySection({ title, questions, vocabulary = [], readingWorkbook, vocabGrammar }: { title: string; questions: Question[]; vocabulary?: VocabularyItem[]; readingWorkbook?: ReadingWorkbook | null; vocabGrammar?: VocabGrammar | null }) {
  const multipleChoice = questions.filter((q) => q.type === "multiple_choice");
  const shortAnswer = questions.filter((q) => q.type === "short_answer");

  return (
    <div className="space-y-10">
      <div className="text-center border-b-2 border-black pb-6 mb-8">
        <h2 className="text-2xl font-black text-black">{title} — 정답 및 해설</h2>
        <p className="text-sm text-gray-500 mt-2">교사용 / 자습 점검용</p>
      </div>

      {vocabulary.length > 0 && <VocabularyAnswers vocabulary={vocabulary} />}

      {multipleChoice.length > 0 && (
        <div className="space-y-4">
          <h3 className="font-bold text-lg text-gray-800 border-b pb-2">객관식 정답 ({multipleChoice.length}문항)</h3>

          {/* Quick answer grid */}
          <div className="grid grid-cols-4 gap-3 mb-6">
            {multipleChoice.map((q) => (
              <div key={q.number} className="flex items-center gap-2 bg-blue-50 rounded-md px-3 py-2 border border-blue-100">
                <span className="font-bold text-gray-700 text-sm w-5">{q.number}.</span>
                <span className="font-black text-primary text-base">{q.answer}</span>
              </div>
            ))}
          </div>

          {/* Detailed explanations */}
          <div className="space-y-5">
            {multipleChoice.map((q) => (
              <div key={q.number} className="break-inside-avoid border rounded-lg p-4 bg-white shadow-sm">
                <div className="flex gap-3 mb-2">
                  <span className="font-bold text-base w-6">{q.number}.</span>
                  <p className="text-base font-medium text-gray-800 flex-1">{q.question}</p>
                </div>
                <div className="pl-9 space-y-1">
                  <p className="text-sm">
                    <span className="font-bold text-primary mr-1">정답:</span>
                    <span className="font-semibold">{q.answer}</span>
                  </p>
                  {q.explanation && (
                    <p className="text-sm text-gray-600">{q.explanation}</p>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {shortAnswer.length > 0 && (
        <div className="space-y-4 pt-6 border-t border-dashed border-gray-300">
          <h3 className="font-bold text-lg text-gray-800 border-b pb-2">서술형 모범 답안 ({shortAnswer.length}문항)</h3>
          <div className="space-y-5">
            {shortAnswer.map((q) => (
              <div key={q.number} className="break-inside-avoid border rounded-lg p-4 bg-amber-50 border-amber-200 shadow-sm">
                <div className="flex gap-3 mb-2">
                  <span className="font-bold text-base w-6">{q.number}.</span>
                  <p className="text-base font-medium text-gray-800 flex-1">{q.question}</p>
                </div>
                <div className="pl-9 space-y-1">
                  <p className="text-sm font-bold text-amber-800">모범 답안:</p>
                  <p className="text-sm font-semibold text-gray-800">{q.answer}</p>
                  {q.explanation && (
                    <p className="text-sm text-gray-600 mt-1">{q.explanation}</p>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {vocabGrammar && (
        <div className="space-y-10 pt-6 border-t border-dashed border-gray-300">
          <WordTestAnswers words={vocabGrammar.words} />
          <GrammarQuizAnswers quiz={vocabGrammar.grammarQuiz} />
        </div>
      )}
    </div>
  );
}

function WritingSection({ title, chunking }: { title: string; chunking: ChunkItem[] }) {
  return (
    <div className="space-y-8">
      <div className="writing-header border-2 border-black">
        <div className="text-center py-4 px-4 border-b-2 border-black">
          <p className="text-xs font-bold tracking-widest text-gray-500">STEP-BY-STEP WRITING</p>
          <h2 className="text-2xl font-black text-black mt-1">{title}</h2>
          <p className="text-sm font-semibold text-gray-600 mt-1">누적 확장 영어 쓰기 연습</p>
        </div>
        <div className="grid grid-cols-3 divide-x-2 divide-black text-sm font-semibold">
          <div className="px-4 py-2">학년/반</div>
          <div className="px-4 py-2">이름</div>
          <div className="px-4 py-2">날짜</div>
        </div>
      </div>

      <div className="bg-amber-50 border border-amber-200 rounded-lg p-4 text-sm text-amber-800 no-print">
        <strong>사용 방법:</strong> 한국어 해석을 읽고, /로 나뉜 칸과 색깔별 첫 글자 힌트를 따라 끊어 쓰세요. 앞에서 쓴 내용을 포함해 문장을 한 단계씩 늘려 쓰세요.
      </div>

      <div className="space-y-12">
        {chunking.map((item, index) => {
          const displayChunks = getDisplayChunks(item.chunks);
          return (
          <div key={index} className="writing-exercise space-y-4">
            <div className="pdf-block flex items-start gap-3 border-b-2 border-gray-800 pb-3">
              <div className="shrink-0 w-8 h-8 rounded-full bg-gray-900 text-white flex items-center justify-center font-bold text-sm">
                {index + 1}
              </div>
              <div className="flex-1">
                <p className="text-gray-800 font-medium text-base leading-relaxed">
                  <span className="font-bold text-gray-500 mr-2">해석</span>
                  {item.korean}
                </p>
              </div>
            </div>

            <div className="space-y-4 pl-0 md:pl-3">
              {displayChunks.map((_, stepIndex) => {
                const stepChunks = displayChunks.slice(0, stepIndex + 1);
                return (
                  <div key={stepIndex} className="writing-step pdf-block grid grid-cols-[112px_1fr] gap-3 items-start">
                    <div className="pt-2 text-right">
                      <span className="inline-block rounded-full border border-gray-300 bg-gray-50 px-3 py-1 text-xs font-bold text-gray-600">
                        {stepIndex + 1}단계
                      </span>
                    </div>
                    <div className="flex flex-wrap gap-x-2 gap-y-2 rounded-lg border border-gray-300 bg-white p-3 min-h-[58px]">
                      {stepChunks.map((chunk, chunkIndex) => (
                        <span key={chunkIndex} className="inline-flex items-center gap-2">
                          {chunkIndex > 0 && <span className="text-gray-400">/</span>}
                          <span
                            className={`inline-flex h-9 items-center rounded border px-2 ${chunkColors[chunkIndex % chunkColors.length]}`}
                            style={{ width: `${Math.min(360, Math.max(100, chunk.trim().length * 12 + 40))}px` }}
                          >
                            <span className="font-serif text-lg font-bold">
                              {chunk.match(/[A-Za-z]/)?.[0] ?? ""}
                            </span>
                          </span>
                        </span>
                      ))}
                    </div>
                  </div>
                );
              })}

              <div className="writing-step pdf-block grid grid-cols-[112px_1fr] gap-3 items-start">
                <div className="pt-2 text-right">
                  <span className="inline-block rounded-full bg-gray-900 px-3 py-1 text-xs font-bold text-white">한 번 더</span>
                  <p className="mt-1 text-[11px] text-gray-500">전체 문장 복습</p>
                </div>
                <div className="rounded-lg border-2 border-gray-400 bg-gray-50/50 px-3">
                  <div className="h-11 border-b border-gray-300" />
                  <div className="h-11" />
                </div>
              </div>
            </div>
          </div>
          );
        })}
      </div>
    </div>
  );
}

const ALL_SECTIONS: PrintSections = {
  passage: true,
  chunking: true,
  vocabulary: true,
  grammar: true,
  chunkingPractice: true,
  syntax: true,
  syntaxLabeled: true,
  reading: false,
  discussion: false,
  writing: false,
  exam: true,
  audio: true,
  syntaxPractice: false,
  essay: false,
  answers: false,
  writingAnswers: false,
  essayAnswers: false,
  wordStudy: false,
  wordTests: true,
  grammarQuiz: true,
  wordRelations: false,
};

export function WorksheetResult({
  worksheetId,
  title,
  passage,
  chunking,
  grammar,
  vocabulary = [],
  syntax = [],
  readingWorkbook,
  onGenerateWorkbook,
  isGeneratingWorkbook = false,
  essayWorkbook,
  onGenerateEssay,
  isGeneratingEssay = false,
  questions,
  vocabGrammar = null,
  onGenerateVocabGrammar,
  isGeneratingVocabGrammar = false,
  onGenerateWordRelations,
  isGeneratingWordRelations = false,
  onMakeHardExam,
  isMakingHardExam = false,
  onGenerateStudy,
  isGeneratingStudy = false,
  onAddSyntaxForms,
  isAddingSyntaxForms = false,
  onAddSyntaxStudy,
  isAddingSyntaxStudy = false,
  printTarget = "worksheet",
  printSections = ALL_SECTIONS,
}: WorksheetResultProps) {
  const printRef = useRef<HTMLDivElement>(null);
  const hasRelations = !!vocabGrammar?.words.some((w) => (w.synonyms?.length ?? 0) > 0 || (w.antonyms?.length ?? 0) > 0);
  const enabled = (Object.keys(ALL_SECTIONS) as (keyof PrintSections)[])
    .filter((key) => printSections[key])
    .filter((key) => key !== "vocabulary" || vocabulary.length > 0 || !!vocabGrammar)
    .filter((key) => !["syntax", "syntaxLabeled", "syntaxPractice"].includes(key) || syntax.length > 0)
    .filter((key) => key !== "reading" || !!readingWorkbook)
    .filter((key) => key !== "essayAnswers" || !!essayWorkbook)
    .filter((key) => !["wordStudy", "wordTests", "grammarQuiz"].includes(key) || !!vocabGrammar)
    .filter((key) => key !== "wordRelations" || hasRelations);
  const firstEnabled = enabled[0];
  const sectionClass = (key: keyof PrintSections) => {
    if (!printSections[key] || (key === "essayAnswers" && !essayWorkbook)) return "print-section print-hide";
    if (["wordStudy", "wordTests", "grammarQuiz"].includes(key) && !vocabGrammar) return "print-section print-hide";
    if (key === "wordRelations" && !hasRelations) return "print-section print-hide";
    // No forced page break before the first printed section
    return key === firstEnabled ? "print-section" : "print-section page-break";
  };

  return (
    <div
      className="worksheet-result-shell w-full bg-white rounded-lg shadow-sm border overflow-hidden"
      data-print-target={printTarget}
    >
      <div className="no-print bg-gray-50 px-6 py-4 border-b">
        <h3 className="text-2xl font-bold text-gray-900">{title}</h3>
      </div>

      {/* Tabbed view — hidden when printing */}
      <div className="no-print">
        <Tabs defaultValue="chunking" className="w-full">
          <div className="px-6 pt-4 border-b bg-white sticky top-0 z-10">
            <TabsList className="w-full grid h-auto grid-cols-2 gap-1 mb-4 sm:grid-cols-3 lg:grid-cols-5 [&>button]:whitespace-normal [&>button]:h-full">
              <TabsTrigger value="chunking" className="text-sm" data-testid="tab-chunking">1. 끊어읽기</TabsTrigger>
              <TabsTrigger value="vocabulary" className="text-sm" data-testid="tab-vocabulary">2. 단어장</TabsTrigger>
              <TabsTrigger value="word-tests" className="text-sm" data-testid="tab-word-tests">2-2. 단어 시험지</TabsTrigger>
              <TabsTrigger value="grammar" className="text-sm" data-testid="tab-grammar">3. 핵심 문법 요약</TabsTrigger>
              <TabsTrigger value="chunking-practice" className="text-sm" data-testid="tab-chunking-practice">4. 끊어읽기 및 해석 빈칸연습</TabsTrigger>
              <TabsTrigger value="syntax" className="text-sm" data-testid="tab-syntax">5. 구문독해</TabsTrigger>
              <TabsTrigger value="syntax-labeled" className="text-sm" data-testid="tab-syntax-labeled">5-2. 구문독해 (성분 표시형)</TabsTrigger>
              <TabsTrigger value="exam" className="text-sm" data-testid="tab-exam">9. 시험지</TabsTrigger>
              <TabsTrigger value="audio" className="text-sm" data-testid="tab-audio">10. 듣기</TabsTrigger>
              <TabsTrigger value="answers" className="text-sm" data-testid="tab-answers">11. 정답지</TabsTrigger>
              <TabsTrigger value="syntax-practice" className="text-sm" data-testid="tab-syntax-practice">13. 구문독해 연습 시험지</TabsTrigger>
              <TabsTrigger value="grammar-quiz" className="text-sm" data-testid="tab-grammar-quiz">18. 지문 문법 20문제</TabsTrigger>
            </TabsList>
          </div>

          <div className="p-6 bg-white min-h-[500px]">
            <TabsContent value="chunking" className="m-0 focus-visible:outline-none">
              <ChunkingSection title={title} passage={passage} chunking={chunking} initialMode="answer" />
            </TabsContent>

            <TabsContent value="chunking-practice" className="m-0 focus-visible:outline-none">
              <ChunkingSection title={title} passage={passage} chunking={chunking} practiceOnly />
            </TabsContent>

            <TabsContent value="vocabulary" className="m-0 focus-visible:outline-none">
              {vocabGrammar ? (
                <WordStudySection vocabGrammar={vocabGrammar} onGenerateRelations={onGenerateWordRelations} isGeneratingRelations={isGeneratingWordRelations} />
              ) : (
                <div className="space-y-4">
                  {vocabulary.length > 0 && (onGenerateVocabGrammar || isGeneratingVocabGrammar) && (
                    <div className="no-print flex flex-wrap items-center justify-between gap-3 rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3" data-testid="banner-make-wordbook">
                      <p className="text-sm text-emerald-900">{isGeneratingVocabGrammar ? "영영 뜻·유의어·반의어를 만드는 중이에요. 1~2분 정도 걸려요." : "영영 뜻풀이·유의어·반의어를 넣은 단어장과 단어 시험지를 만들 수 있어요."}</p>
                      {onGenerateVocabGrammar && <Button size="sm" onClick={onGenerateVocabGrammar} disabled={isGeneratingVocabGrammar} data-testid="button-make-wordbook">{isGeneratingVocabGrammar ? "만드는 중..." : "영영·유의어·반의어 넣기"}</Button>}
                    </div>
                  )}
                  <VocabularySection vocabulary={vocabulary} onGenerate={onGenerateStudy} isGenerating={isGeneratingStudy} />
                </div>
              )}
            </TabsContent>

            <TabsContent value="grammar" className="m-0 focus-visible:outline-none">
              <GrammarSection grammar={grammar} />
            </TabsContent>

            <TabsContent value="syntax" className="m-0 focus-visible:outline-none">
              <SyntaxSection syntax={syntax} onGenerate={onGenerateStudy} isGenerating={isGeneratingStudy} />
            </TabsContent>
            <TabsContent value="syntax-labeled" className="m-0 focus-visible:outline-none">
              <SyntaxLabeledSection syntax={syntax} onGenerate={onGenerateStudy} isGenerating={isGeneratingStudy} onAddForms={onAddSyntaxForms} isAddingForms={isAddingSyntaxForms} onAddStudy={onAddSyntaxStudy} isAddingStudy={isAddingSyntaxStudy} />
            </TabsContent>
            <TabsContent value="syntax-practice" className="m-0 focus-visible:outline-none">
              <SyntaxPracticeSection syntax={syntax} />
            </TabsContent>

            <TabsContent value="audio" className="m-0 focus-visible:outline-none">
              <AudioSection
                worksheetId={worksheetId}
                title={title}
                passage={passage}
                chunking={chunking}
              />
            </TabsContent>

            <TabsContent value="exam" className="m-0 focus-visible:outline-none">
              <ExamSection title={title} questions={questions} vocabulary={vocabulary} showAnswers={false} onMakeHard={onMakeHardExam} isMakingHard={isMakingHardExam} />
            </TabsContent>


            <TabsContent value="answers" className="m-0 focus-visible:outline-none">
              <AnswerKeySection title={title} questions={questions} vocabulary={vocabulary} readingWorkbook={readingWorkbook} vocabGrammar={vocabGrammar} />
            </TabsContent>
            <TabsContent value="word-tests" className="m-0 focus-visible:outline-none">
              <WordTestSheet vocabGrammar={vocabGrammar} onGenerate={onGenerateVocabGrammar} isGenerating={isGeneratingVocabGrammar} onGenerateRelations={onGenerateWordRelations} isGeneratingRelations={isGeneratingWordRelations} />
            </TabsContent>
            <TabsContent value="grammar-quiz" className="m-0 focus-visible:outline-none">
              <GrammarQuizSection vocabGrammar={vocabGrammar} onGenerate={onGenerateVocabGrammar} isGenerating={isGeneratingVocabGrammar} />
            </TabsContent>
          </div>
        </Tabs>
      </div>

      {/* Print/PDF layout — split into worksheet (for students) and answer key (for teachers) */}
      <div id="print-worksheet" ref={printRef} className="print-layout space-y-0" style={{ display: "none" }}>
        <div className={sectionClass("passage")}>
          <div className="print-section-header">원문 지문</div>
          <PassageSection title={title} passage={passage} />
        </div>

        <div className={sectionClass("chunking")}>
          <div className="print-section-header">1. 끊어읽기</div>
          <ChunkingSection title={title} passage={passage} chunking={chunking} answerOnly />
        </div>

        {(vocabulary.length > 0 || vocabGrammar) && (
          <div className={sectionClass("vocabulary")}>
            <div className="print-section-header">2. 단어장</div>
            {vocabGrammar ? <WordStudySection vocabGrammar={vocabGrammar} printMode /> : <VocabularySection vocabulary={vocabulary} />}
          </div>
        )}

        {vocabGrammar && (hasRelations ? (["ee", "ek+ke", "rel"] as const) : (["ee", "ek+ke"] as const)).map((part) => (
          <div key={part} className={((c) => part !== "ee" && !c.includes("print-hide") && !c.includes("page-break") ? `${c} page-break` : c)(sectionClass("wordTests"))}>
            <div className="print-section-header">2-2. 단어 시험지</div>
            <WordTestSheet vocabGrammar={vocabGrammar} part={part} />
          </div>
        ))}

        <div className={sectionClass("grammar")}>
          <div className="print-section-header">3. 핵심 문법 요약</div>
          <GrammarSection grammar={grammar} />
        </div>

        <div className={sectionClass("chunkingPractice")}>
          <div className="print-section-header">4. 끊어읽기 및 해석 빈칸연습</div>
          <ChunkingSection title={title} passage={passage} chunking={chunking} practiceOnly />
        </div>

        {syntax.length > 0 && (
          <div className={sectionClass("syntax")}>
            <div className="print-section-header">5. 구문독해</div>
            <SyntaxSection syntax={syntax} />
          </div>
        )}

        {syntax.length > 0 && (
          <div className={sectionClass("syntaxLabeled")}>
            <div className="print-section-header">5-2. 구문독해 (성분 표시형)</div>
            <SyntaxLabeledSection syntax={syntax} />
          </div>
        )}


        <div className={sectionClass("exam")}>
          <div className="print-section-header">9. 시험지</div>
          <ExamSection title={title} questions={questions} vocabulary={vocabulary} showAnswers={false} />
        </div>

        <div className={sectionClass("audio")}>
          <div className="print-section-header">10. 듣기</div>
          <ListeningPrintSection passage={passage} chunking={chunking} />
        </div>

        {syntax.length > 0 && (
          <div className={sectionClass("syntaxPractice")}>
            <div className="print-section-header">13. 구문독해 연습 시험지</div>
            <SyntaxPracticeSection syntax={syntax} />
          </div>
        )}

        {vocabGrammar && (
          <>
            <div className={sectionClass("grammarQuiz")}>
              <div className="print-section-header">18. 지문 문법 20문제</div>
              <GrammarQuizSection vocabGrammar={vocabGrammar} />
            </div>
          </>
        )}

        <div className={sectionClass("answers")}>
          <div className="print-section-header">11. 정답지</div>
          <AnswerKeySection title={title} questions={questions} vocabulary={vocabulary} readingWorkbook={readingWorkbook} vocabGrammar={vocabGrammar} />
        </div>
      </div>

      <div id="print-answers" className="print-layout space-y-0" style={{ display: "none" }}>
        <div className="print-section">
          <div className="print-section-header">11. 정답지</div>
          <AnswerKeySection title={title} questions={questions} vocabulary={vocabulary} readingWorkbook={readingWorkbook} vocabGrammar={vocabGrammar} />
        </div>
      </div>
    </div>
  );
}
