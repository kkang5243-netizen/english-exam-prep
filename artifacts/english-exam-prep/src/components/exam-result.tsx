import { Badge } from "@/components/ui/badge";
import type { ExamQuestion } from "@workspace/api-client-react";

interface ExamResultProps {
  title: string;
  examType: string;
  questions: ExamQuestion[];
}

const circled = ["①", "②", "③", "④", "⑤", "⑥", "⑦"];

function ExamHeader({ title, examType, totalPoints }: { title: string; examType: string; totalPoints: number }) {
  return (
    <div className="mb-8 border-b-2 border-black pb-6">
      <div className="text-center space-y-1 mb-4">
        <p className="text-xs font-bold tracking-widest uppercase text-gray-500">제니스영어</p>
        <h2 className="text-3xl font-black text-black">{title}</h2>
        <p className="text-base font-bold text-gray-700">중학교 2학년 영어 {examType}</p>
      </div>
      <div className="flex justify-between items-end text-sm font-semibold pt-4 text-gray-700 w-full max-w-2xl mx-auto gap-4">
        <div className="flex items-center gap-2 flex-1">
          <span className="shrink-0">반:</span>
          <span className="flex-1 border-b border-gray-500 pb-0.5">&nbsp;</span>
        </div>
        <div className="flex items-center gap-2 flex-1">
          <span className="shrink-0">이름:</span>
          <span className="flex-1 border-b border-gray-500 pb-0.5">&nbsp;</span>
        </div>
        <div className="flex items-center gap-2 flex-1">
          <span className="shrink-0">점수:</span>
          <span className="flex-1 border-b border-gray-500 pb-0.5">&nbsp;</span>
          <span>/ {totalPoints}</span>
        </div>
      </div>
    </div>
  );
}

function QuestionBlock({ q }: { q: ExamQuestion }) {
  return (
    <div className="break-inside-avoid space-y-3">
      {q.passage && (
        <div className="border border-gray-400 rounded-md bg-gray-50 p-4 leading-relaxed font-serif text-[15px] whitespace-pre-wrap">
          {q.passage}
        </div>
      )}
      <div className="flex gap-3 items-start">
        <span className="font-bold text-lg leading-tight shrink-0">{q.number}.</span>
        <div className="flex-1 space-y-0.5">
          <div className="flex items-center gap-2 flex-wrap">
            <Badge variant="outline" className="text-[11px] font-semibold px-2 py-0 border-gray-300 bg-gray-50 text-gray-500">
              {q.category}
            </Badge>
            <span className="text-xs font-semibold text-gray-400">[{q.points}점]</span>
          </div>
          <p className="text-base leading-relaxed font-medium pt-1">{q.question}</p>
        </div>
      </div>
      {q.choices && q.choices.length > 0 && (
        <div className="pl-8 space-y-1.5">
          {q.choices.map((choice, i) => (
            <div key={i} className="flex gap-2 text-[15px]">
              <span className="w-6 shrink-0">{circled[i]}</span>
              <span>{choice.replace(/^[①②③④⑤⑥⑦]\s*/, "")}</span>
            </div>
          ))}
        </div>
      )}
      {q.type === "short_answer" && (
        <div className="pl-8 space-y-2 writing-lines pt-1">
          <div className="border border-gray-300 rounded bg-gray-50/50 break-inside-avoid">
            <div className="h-8 border-b border-gray-300" />
            <div className="h-8" />
          </div>
        </div>
      )}
    </div>
  );
}

function ExamPaper({ title, examType, questions }: ExamResultProps) {
  const totalPoints = questions.reduce((sum, q) => sum + (q.points || 0), 0);
  return (
    <div className="space-y-8">
      <ExamHeader title={title} examType={examType} totalPoints={totalPoints} />
      <div className="grid gap-8">
        {questions.map((q) => (
          <QuestionBlock key={q.number} q={q} />
        ))}
      </div>
    </div>
  );
}

function ExamAnswerKey({ title, examType, questions }: ExamResultProps) {
  const totalPoints = questions.reduce((sum, q) => sum + (q.points || 0), 0);
  return (
    <div className="space-y-8">
      <div className="text-center border-b-2 border-black pb-6 mb-8">
        <h2 className="text-2xl font-black text-black">{title} — 정답 및 해설</h2>
        <p className="text-sm text-gray-500 mt-2">{examType} · 총 {totalPoints}점 · 교사용</p>
      </div>

      {/* Quick answer grid */}
      <div className="grid grid-cols-4 gap-3 mb-6">
        {questions.map((q) => (
          <div key={q.number} className="flex items-center gap-2 bg-blue-50 rounded-md px-3 py-2 border border-blue-100">
            <span className="font-bold text-gray-700 text-sm w-6">{q.number}.</span>
            <span className="font-black text-primary text-base truncate">{q.answer}</span>
          </div>
        ))}
      </div>

      {/* Detailed explanations */}
      <div className="space-y-4">
        {questions.map((q) => (
          <div key={q.number} className="break-inside-avoid border rounded-lg p-4 bg-white shadow-sm">
            <div className="flex gap-3 mb-2 items-start">
              <span className="font-bold text-base w-7 shrink-0">{q.number}.</span>
              <div className="flex-1">
                <div className="flex items-center gap-2 mb-1">
                  <Badge variant="outline" className="text-[11px] font-semibold px-2 py-0 border-gray-300 bg-gray-50 text-gray-500">
                    {q.category}
                  </Badge>
                  <span className="text-xs font-semibold text-gray-400">[{q.points}점]</span>
                </div>
                <p className="text-sm font-medium text-gray-800">{q.question}</p>
              </div>
            </div>
            <div className="pl-10 space-y-1">
              <p className="text-sm">
                <span className="font-bold text-primary mr-1">정답:</span>
                <span className="font-semibold">{q.answer}</span>
              </p>
              {q.explanation && <p className="text-sm text-gray-600">{q.explanation}</p>}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

export function ExamResult({ title, examType, questions }: ExamResultProps) {
  return (
    <div className="w-full bg-white rounded-lg shadow-sm border overflow-hidden">
      <div className="bg-gray-50 px-6 py-4 border-b flex items-center justify-between">
        <h3 className="text-2xl font-bold text-gray-900">{title}</h3>
        <Badge className="text-sm">{examType}</Badge>
      </div>

      {/* On-screen preview — hidden when printing */}
      <div className="no-print p-6 bg-white min-h-[500px]">
        <ExamPaper title={title} examType={examType} questions={questions} />
        <div className="mt-12 pt-8 border-t-2 border-dashed border-gray-300">
          <ExamAnswerKey title={title} examType={examType} questions={questions} />
        </div>
      </div>

      {/* Print/PDF layout — split into exam paper (students) and answer key (teachers) */}
      <div id="print-exam" className="print-layout space-y-0" style={{ display: "none" }}>
        <div className="print-section">
          <ExamPaper title={title} examType={examType} questions={questions} />
        </div>
      </div>

      <div id="print-exam-answers" className="print-layout space-y-0" style={{ display: "none" }}>
        <div className="print-section">
          <ExamAnswerKey title={title} examType={examType} questions={questions} />
        </div>
      </div>
    </div>
  );
}
