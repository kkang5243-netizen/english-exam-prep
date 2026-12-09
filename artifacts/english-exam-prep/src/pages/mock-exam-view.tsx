import { useState, useRef, useEffect, useMemo } from "react";
import { useRoute, Link } from "wouter";
import { 
  useGetMockExam, 
  getGetMockExamQueryKey,
  useUpdateMockExam
} from "@workspace/api-client-react";
import type { 
  MockExamQuestion, 
  MockExamQuestionReviewStatus,
  MockExamInputStatus 
} from "@workspace/api-client-react";
import { Button } from "@/components/ui/button";
import { useToast } from "@/hooks/use-toast";
import { useQueryClient } from "@tanstack/react-query";
import { 
  ArrowLeft, Loader2, FileDown, CheckCircle2, AlertTriangle, 
  ArrowUp, ArrowDown, Trash2, Save, BadgeCheck, X, Pencil, Printer,
  GraduationCap, Clock, FileText, Check, FileCheck, Columns2, Eye
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Textarea } from "@/components/ui/textarea";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Separator } from "@/components/ui/separator";
import { Checkbox } from "@/components/ui/checkbox";
import { renderElementToPdf } from "@/lib/pdf";
import { jsPDF, html2canvas } from "@/lib/pdf-runtime";
import { SchoolExamPaper, orderForSchoolPaper, type PaperItem } from "@/components/school-exam-paper";
import { downloadSchoolPaperPdf } from "@/lib/school-paper-pdf";
import { liftEmbeddedChoices } from "@/lib/embedded-choices";

const REVIEW_STATUS_LABELS: Record<MockExamQuestionReviewStatus, { label: string, color: string }> = {
  ai_generated: { label: "AI 생성 완료", color: "bg-blue-100 text-blue-700 border-blue-200" },
  needs_verification: { label: "정답 검증 필요", color: "bg-amber-100 text-amber-700 border-amber-200" },
  in_review: { label: "교사 검토 중", color: "bg-purple-100 text-purple-700 border-purple-200" },
  revised: { label: "수정 완료", color: "bg-teal-100 text-teal-700 border-teal-200" },
  approved: { label: "최종 승인", color: "bg-green-100 text-green-700 border-green-200" }
};

const CIRCLE_NUMBERS = ["①", "②", "③", "④", "⑤"];

function EditableQuestionCard({
  question,
  index,
  total,
  selected,
  onToggleSelect,
  onUpdate,
  onMoveUp,
  onMoveDown,
  onDelete
}: {
  question: MockExamQuestion;
  index: number;
  total: number;
  selected: boolean;
  onToggleSelect: (checked: boolean) => void;
  onUpdate: (q: MockExamQuestion) => void;
  onMoveUp: () => void;
  onMoveDown: () => void;
  onDelete: () => void;
}) {
  const [isEditing, setIsEditing] = useState(false);
  const [draft, setDraft] = useState<MockExamQuestion>(question);

  useEffect(() => { setDraft(question); }, [question]);

  const handleSave = () => {
    onUpdate({ ...draft, reviewStatus: "revised" });
    setIsEditing(false);
  };

  const handleApprove = () => {
    onUpdate({ ...question, reviewStatus: "approved" });
  };

  if (isEditing) {
    return (
      <div className="border-2 border-primary/50 bg-primary/5 rounded-lg p-5 mb-4 shadow-sm relative">
        <div className="flex justify-between items-center mb-4">
          <Badge variant="outline" className="font-mono text-sm bg-white">Question {question.number}</Badge>
          <div className="flex gap-2">
            <Button size="sm" variant="ghost" onClick={() => setIsEditing(false)}>취소</Button>
            <Button size="sm" onClick={handleSave}><Save className="w-4 h-4 mr-2" />저장</Button>
          </div>
        </div>

        <div className="space-y-4">
          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label>카테고리</Label>
              <Input value={draft.category} onChange={e => setDraft({...draft, category: e.target.value})} />
            </div>
            <div className="space-y-2">
              <Label>배점</Label>
              <Input type="number" step="0.1" value={draft.points} onChange={e => setDraft({...draft, points: Number(e.target.value)})} />
            </div>
          </div>

          {(draft.format === "multiple_choice" || draft.format === "short_answer") && draft.passage !== null && (
            <div className="space-y-2">
              <Label>지문</Label>
              <Textarea className="min-h-[100px]" value={draft.passage || ""} onChange={e => setDraft({...draft, passage: e.target.value})} />
            </div>
          )}
          
          <div className="space-y-2">
            <Label>발문 (질문)</Label>
            <Input value={draft.question} onChange={e => setDraft({...draft, question: e.target.value})} />
          </div>

          {draft.format === "multiple_choice" && draft.choices && (
            <div className="space-y-2">
              <Label>선택지</Label>
              {draft.choices.map((c, i) => (
                <div key={i} className="flex items-center gap-2">
                  <span className="shrink-0 w-6 font-bold">{CIRCLE_NUMBERS[i]}</span>
                  <Input value={c} onChange={e => {
                    const newChoices = [...draft.choices!];
                    newChoices[i] = e.target.value;
                    setDraft({...draft, choices: newChoices});
                  }} />
                </div>
              ))}
            </div>
          )}

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label>정답</Label>
              <Input value={draft.answer} onChange={e => setDraft({...draft, answer: e.target.value})} />
            </div>
            <div className="space-y-2">
              <Label>정답 근거</Label>
              <Input value={draft.evidence} onChange={e => setDraft({...draft, evidence: e.target.value})} />
            </div>
          </div>
          
          <div className="space-y-2">
            <Label>해설</Label>
            <Textarea value={draft.explanation} onChange={e => setDraft({...draft, explanation: e.target.value})} />
          </div>
        </div>
      </div>
    );
  }

  const hasWarning = question.validation.ambiguityDetected || !question.validation.singleCorrectAnswer || !question.validation.evidenceExists;

  return (
    <div className={`border rounded-lg p-5 mb-4 shadow-sm bg-white transition-colors ${question.reviewStatus === 'approved' ? 'border-green-300 bg-green-50/30' : 'hover:border-gray-300'} ${!selected ? 'opacity-60' : ''}`}>
      <div className="flex justify-between items-start mb-4">
        <div className="flex items-center gap-3 flex-wrap">
          <Checkbox
            checked={selected}
            onCheckedChange={(v) => onToggleSelect(v === true)}
            className="h-5 w-5"
            aria-label={`문항 ${question.number} 선택`}
          />
          <Badge variant="outline" className="font-mono text-base font-bold bg-gray-100">{question.number}</Badge>
          <Badge className={REVIEW_STATUS_LABELS[question.reviewStatus].color} variant="outline">
            {REVIEW_STATUS_LABELS[question.reviewStatus].label}
          </Badge>
          <Badge variant="secondary">{question.category}</Badge>
          <Badge variant="outline" className="bg-blue-50 text-blue-700 border-blue-200">
            {question.format === "multiple_choice" ? "객관식" : question.format === "short_answer" ? "단답형" : question.format === "essay" ? "서술형" : "영작형"}
          </Badge>
          <Badge variant="outline" className="bg-amber-50 text-amber-700 border-amber-200">
            {question.difficulty === "basic" ? "기본" : question.difficulty === "mid_high" ? "중상" : question.difficulty === "high" ? "고난도" : "최상위"}
          </Badge>
          <span className="font-semibold text-gray-700 ml-2">{question.points}점</span>
        </div>
        <div className="flex items-center gap-1 opacity-60 hover:opacity-100 transition-opacity">
          <Button variant="ghost" size="icon" className="h-8 w-8" onClick={onMoveUp} disabled={index === 0}><ArrowUp className="w-4 h-4" /></Button>
          <Button variant="ghost" size="icon" className="h-8 w-8" onClick={onMoveDown} disabled={index === total - 1}><ArrowDown className="w-4 h-4" /></Button>
          <Button variant="ghost" size="icon" className="h-8 w-8 text-blue-600 hover:text-blue-700 hover:bg-blue-50" onClick={() => setIsEditing(true)}><Pencil className="w-4 h-4" /></Button>
          <Button variant="ghost" size="icon" className="h-8 w-8 text-destructive hover:text-destructive hover:bg-destructive/10" onClick={onDelete}><Trash2 className="w-4 h-4" /></Button>
        </div>
      </div>

      {hasWarning && question.reviewStatus !== "approved" && question.reviewStatus !== "revised" && (
        <div className="mb-4 p-3 bg-amber-50 border border-amber-200 rounded-md flex gap-2 text-amber-800 text-sm">
          <AlertTriangle className="w-5 h-5 shrink-0" />
          <div>
            <strong className="block mb-1">AI 검증 경고 (확인 필요)</strong>
            <p>{question.validation.reviewMessage}</p>
          </div>
        </div>
      )}

      <div className="space-y-4">
        {question.passage && (
          <div className="p-4 bg-gray-50 border rounded-md whitespace-pre-wrap font-serif leading-relaxed text-sm">
            {question.passage}
          </div>
        )}
        
        <div className="font-semibold text-lg">
          <p className="whitespace-pre-wrap">{question.question}</p>
        </div>

        {question.choices && question.choices.length > 0 && (
          <div className="pl-6 space-y-2">
            {question.choices.map((choice, i) => (
              <div key={i} className={`text-base ${question.answer === (i+1).toString() ? "font-bold text-primary" : "text-gray-700"}`}>
                {CIRCLE_NUMBERS[i] || `(${i+1})`} {choice}
              </div>
            ))}
          </div>
        )}

        {(question.format === "essay" || question.format === "writing") && question.rubric && (
          <div className="mt-4 p-4 bg-gray-50 border rounded-md space-y-3 text-sm">
            <div className="flex gap-2">
              <span className="font-bold text-gray-700 shrink-0">모범 답안:</span>
              <span className="text-primary font-medium">{question.rubric.modelAnswer}</span>
            </div>
            {question.rubric.requiredElements.length > 0 && (
              <div className="flex gap-2">
                <span className="font-bold text-gray-700 shrink-0">필수 요소:</span>
                <span className="text-gray-600">{question.rubric.requiredElements.join(", ")}</span>
              </div>
            )}
            <div className="mt-2 pt-2 border-t border-gray-200">
              <span className="font-bold text-gray-700 block mb-1">채점 기준표:</span>
              <ul className="list-disc list-inside pl-4 space-y-1 text-gray-600">
                {question.rubric.scoringRubric.map((r, i) => (
                  <li key={i}>{r.condition} <span className="font-medium text-gray-900 ml-2">({r.score}점)</span></li>
                ))}
              </ul>
            </div>
          </div>
        )}

        <div className="mt-4 pt-4 border-t border-dashed space-y-2 text-sm bg-gray-50/50 p-3 rounded">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="flex gap-2">
              <span className="font-bold text-gray-700 shrink-0">정답:</span>
              <span className="text-red-600 font-bold">{question.answer}</span>
            </div>
            {question.evidence && (
              <div className="flex gap-2">
                <span className="font-bold text-gray-700 shrink-0">근거:</span>
                <span className="text-gray-600 italic">{question.evidence}</span>
              </div>
            )}
          </div>
          <div className="flex gap-2">
            <span className="font-bold text-gray-700 shrink-0">해설:</span>
            <span className="text-gray-600">{question.explanation}</span>
          </div>
          {question.sourceReference && question.sourceType === "textbook" && (
            <div className="flex gap-2 text-xs text-gray-500 mt-2">
              <span className="font-semibold">연계 정보:</span>
              {question.sourceReference.lesson} | 문법: {question.sourceReference.grammarPoints.join(", ")} | 어휘: {question.sourceReference.vocabularyPoints.join(", ")}
            </div>
          )}
        </div>
        
        {question.reviewStatus !== "approved" && (
          <div className="mt-4 pt-4 border-t flex justify-end">
            <Button size="sm" variant="outline" className="border-green-600 text-green-700 hover:bg-green-50" onClick={handleApprove}>
              <CheckCircle2 className="w-4 h-4 mr-2" />
              최종 승인
            </Button>
          </div>
        )}
      </div>
    </div>
  );
}

export function MockExamView() {
  const [, params] = useRoute("/mock-exams/:id");
  const id = params?.id ? Number(params.id) : NaN;
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const { data: exam, isLoading, isError } = useGetMockExam(id, {
    query: { enabled: Number.isFinite(id), queryKey: getGetMockExamQueryKey(id) },
  });

  const updateExam = useUpdateMockExam();
  
  const [localQuestions, setLocalQuestions] = useState<MockExamQuestion[]>([]);
  const [selectedNumbers, setSelectedNumbers] = useState<Set<number>>(new Set());
  const initializedForId = useRef<number | null>(null);

  // Sync with server data on load
  useEffect(() => {
    if (exam && initializedForId.current !== id) {
      initializedForId.current = id;
      setLocalQuestions(exam.questions.map(liftEmbeddedChoices));
      setSelectedNumbers(new Set(exam.questions.map(q => q.number)));
    }
  }, [exam, id]);

  const [isPdfLoading, setIsPdfLoading] = useState(false);
  // 학교 시험지(2단) vs 기본(1단). 기출문제 만들기로 만든 시험은 2단이 기본.
  const [paperLayout, setPaperLayout] = useState<"school" | "standard" | null>(null);
  const [viewTab, setViewTab] = useState<"edit" | "paper">("edit");
  const previewRef = useRef<HTMLDivElement>(null);
  const [previewWidth, setPreviewWidth] = useState(794);

  useEffect(() => {
    if (exam && paperLayout === null) {
      const school = exam.config.examStyle === "past_exam";
      setPaperLayout(school ? "school" : "standard");
      if (school) setViewTab("paper");
    }
  }, [exam, paperLayout]);

  useEffect(() => {
    const el = previewRef.current;
    if (!el) return;
    const ro = new ResizeObserver(([entry]) => setPreviewWidth(Math.floor(entry.contentRect.width) - 24));
    ro.observe(el);
    return () => ro.disconnect();
  }, [viewTab, paperLayout]);

  // Stats
  const approvedCount = localQuestions.filter(q => q.reviewStatus === "approved").length;
  const totalScore = localQuestions.reduce((acc, q) => acc + q.points, 0);
  const targetScore = exam?.config.totalScore || 100;
  
  const handleUpdateQuestion = (updated: MockExamQuestion) => {
    setLocalQuestions(prev => prev.map(q => q.number === updated.number ? updated : q));
  };

  const handleMove = (index: number, direction: 'up' | 'down') => {
    const target = direction === 'up' ? index - 1 : index + 1;
    if (target < 0 || target >= localQuestions.length) return;
    // Track selection by position through the renumbering
    const selectedFlags = localQuestions.map(q => selectedNumbers.has(q.number));
    const newQuestions = [...localQuestions];
    [newQuestions[target], newQuestions[index]] = [newQuestions[index], newQuestions[target]];
    [selectedFlags[target], selectedFlags[index]] = [selectedFlags[index], selectedFlags[target]];
    // Reassign numbers
    newQuestions.forEach((q, i) => { q.number = i + 1; });
    setLocalQuestions(newQuestions);
    setSelectedNumbers(new Set(newQuestions.filter((_, i) => selectedFlags[i]).map(q => q.number)));
  };

  const handleDelete = (index: number) => {
    // Track selection by position through the renumbering
    const selectedFlags = localQuestions.map(q => selectedNumbers.has(q.number));
    selectedFlags.splice(index, 1);
    const newQuestions = localQuestions.filter((_, i) => i !== index);
    newQuestions.forEach((q, i) => { q.number = i + 1; });
    setLocalQuestions(newQuestions);
    setSelectedNumbers(new Set(newQuestions.filter((_, i) => selectedFlags[i]).map(q => q.number)));
  };

  const toggleSelect = (number: number, checked: boolean) => {
    setSelectedNumbers(prev => {
      const next = new Set(prev);
      if (checked) next.add(number); else next.delete(number);
      return next;
    });
  };

  const allSelected = localQuestions.length > 0 && localQuestions.every(q => selectedNumbers.has(q.number));
  const selectedQuestions = localQuestions.filter(q => selectedNumbers.has(q.number));
  const selectedScore = selectedQuestions.reduce((acc, q) => acc + q.points, 0);
  const isSchoolLayout = paperLayout === "school";
  const paperItems = useMemo(() => orderForSchoolPaper(selectedQuestions), [selectedQuestions]);
  // Teacher sheet follows the same numbering as the student paper.
  const teacherItems: PaperItem[] = isSchoolLayout
    ? paperItems
    : selectedQuestions.map((q, i) => ({ q, numberText: `${i + 1}.`, label: `${i + 1}번`, subjective: q.format !== "multiple_choice" }));

  const handleSelectAll = (checked: boolean) => {
    setSelectedNumbers(checked ? new Set(localQuestions.map(q => q.number)) : new Set());
  };

  const saveToServer = (status: MockExamInputStatus = exam?.status || "draft") => {
    if (!exam) return;
    updateExam.mutate({
      id,
      data: {
        title: exam.title,
        status,
        config: exam.config,
        questions: localQuestions
      }
    }, {
      onSuccess: () => {
        toast({ title: "저장 완료", description: "변경사항이 서버에 저장되었습니다." });
        queryClient.invalidateQueries({ queryKey: getGetMockExamQueryKey(id) });
      },
      onError: () => {
        toast({ title: "저장 실패", description: "오류가 발생했습니다.", variant: "destructive" });
      }
    });
  };

  const handleMarkFinal = () => {
    if (approvedCount < localQuestions.length) {
      toast({ title: "승인되지 않은 문항이 있습니다", description: "모든 문항을 검토하고 '최종 승인' 처리해주세요.", variant: "destructive" });
      return;
    }
    saveToServer("final");
  };

  const handleSavePdf = async () => {
    const studentEl = document.getElementById("print-student-exam");
    const teacherEl = document.getElementById("print-teacher-exam");
    if (!studentEl || !teacherEl || !exam) return;
    if (selectedQuestions.length === 0) {
      toast({ title: "선택된 문항이 없습니다", description: "PDF에 포함할 문항을 하나 이상 선택해주세요.", variant: "destructive" });
      return;
    }

    setIsPdfLoading(true);
    try {
      const schoolRoot = document.getElementById("school-paper-root");
      if (isSchoolLayout && schoolRoot) {
        await downloadSchoolPaperPdf(schoolRoot, `${exam.title}_학생용_시험지.pdf`);
      } else {
        await renderElementToPdf(studentEl, `${exam.title}_학생용_시험지.pdf`, { jsPDF, html2canvas });
      }
      await renderElementToPdf(teacherEl, `${exam.title}_교사용_해설지.pdf`, { jsPDF, html2canvas });
      toast({ title: "PDF 저장 완료", description: "시험지와 해설지가 저장되었습니다." });
    } catch (err) {
      toast({ title: "PDF 저장 실패", description: err instanceof Error ? err.message : "오류가 발생했습니다.", variant: "destructive" });
    } finally {
      setIsPdfLoading(false);
    }
  };

  if (isLoading) return <div className="flex h-[calc(100vh-4rem)] items-center justify-center"><Loader2 className="w-8 h-8 animate-spin text-primary" /></div>;
  if (isError || !exam) return <div className="p-8 text-center">모의고사를 찾을 수 없습니다.</div>;

  const handlePrint = () => {
    if (selectedQuestions.length === 0) {
      toast({ title: "선택된 문항이 없습니다", description: "인쇄할 문항을 하나 이상 선택해주세요.", variant: "destructive" });
      return;
    }
    window.print();
  };

  return (
    <div className={`container mx-auto px-4 py-8 max-w-5xl ${isSchoolLayout ? "sp-print-host" : ""}`}>
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center mb-6 gap-4 no-print">
        <div>
          <div className="flex items-center gap-2 mb-2">
            <Link href="/mock-exams">
              <Button variant="ghost" size="sm" className="text-gray-500 hover:text-gray-900 -ml-2">
                <ArrowLeft className="w-4 h-4 mr-1" /> 목록
              </Button>
            </Link>
            <Badge variant={exam.status === "final" ? "default" : "secondary"}>
              {exam.status === "final" ? "최종본" : "작성 중"}
            </Badge>
          </div>
          <h1 className="text-2xl font-bold tracking-tight text-gray-900">{exam.title}</h1>
        </div>
        
        <div className="flex flex-wrap gap-2">
          <Button variant="outline" onClick={() => saveToServer()} disabled={updateExam.isPending}>
            <Save className="w-4 h-4 mr-2" /> 
            {updateExam.isPending ? "저장 중..." : "임시 저장"}
          </Button>
          {isSchoolLayout && (
            <Button variant="outline" onClick={handlePrint}>
              <Printer className="w-4 h-4 mr-2" /> 인쇄
            </Button>
          )}
          <Button variant="outline" onClick={handleSavePdf} disabled={isPdfLoading}>
            {isPdfLoading ? <Loader2 className="w-4 h-4 mr-2 animate-spin" /> : <FileDown className="w-4 h-4 mr-2" />}
            PDF 다운로드
          </Button>
          {exam.status !== "final" && (
            <Button onClick={handleMarkFinal} className="bg-green-600 hover:bg-green-700 text-white" disabled={updateExam.isPending}>
              <BadgeCheck className="w-4 h-4 mr-2" /> 최종본 확정
            </Button>
          )}
        </div>
      </div>

      <div className="no-print mb-6 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="inline-flex rounded-lg border bg-white p-1 shadow-sm" role="tablist" aria-label="보기">
          <button type="button" role="tab" aria-selected={viewTab === "edit"} onClick={() => setViewTab("edit")}
            className={`flex items-center gap-1.5 rounded-md px-3 py-1.5 text-sm font-medium ${viewTab === "edit" ? "bg-primary text-primary-foreground" : "text-gray-600 hover:text-gray-900"}`}>
            <Pencil className="w-4 h-4" /> 문항 편집
          </button>
          <button type="button" role="tab" aria-selected={viewTab === "paper"} onClick={() => setViewTab("paper")}
            className={`flex items-center gap-1.5 rounded-md px-3 py-1.5 text-sm font-medium ${viewTab === "paper" ? "bg-primary text-primary-foreground" : "text-gray-600 hover:text-gray-900"}`}>
            <Eye className="w-4 h-4" /> 시험지 미리보기
          </button>
        </div>
        <div className="flex items-center gap-2 text-sm">
          <span className="text-gray-500">시험지 형식</span>
          <div className="inline-flex rounded-lg border bg-white p-1 shadow-sm" role="radiogroup" aria-label="시험지 형식">
            <button type="button" role="radio" aria-checked={isSchoolLayout} onClick={() => setPaperLayout("school")}
              className={`flex items-center gap-1.5 rounded-md px-3 py-1.5 font-medium ${isSchoolLayout ? "bg-gray-900 text-white" : "text-gray-600 hover:text-gray-900"}`}>
              <Columns2 className="w-4 h-4" /> 학교 시험지 (2단)
            </button>
            <button type="button" role="radio" aria-checked={!isSchoolLayout} onClick={() => setPaperLayout("standard")}
              className={`flex items-center gap-1.5 rounded-md px-3 py-1.5 font-medium ${!isSchoolLayout ? "bg-gray-900 text-white" : "text-gray-600 hover:text-gray-900"}`}>
              <FileText className="w-4 h-4" /> 기본 (1단)
            </button>
          </div>
        </div>
      </div>

      {viewTab === "paper" && !isSchoolLayout && (
        <div className="no-print mb-6 rounded-lg border bg-white p-6 text-sm text-gray-600">
          기본(1단) 형식은 PDF 다운로드로 확인할 수 있습니다. 학교 시험지와 같은 화면 미리보기는 <strong>학교 시험지 (2단)</strong> 형식을 선택하세요.
        </div>
      )}

      {isSchoolLayout && (
        <div ref={previewRef} className={viewTab === "paper" ? "mb-6" : ""}>
          {viewTab === "paper" && selectedQuestions.length === 0 && (
            <div className="no-print rounded-lg border bg-white p-6 text-sm text-gray-600">선택된 문항이 없습니다. 문항 편집에서 시험지에 넣을 문항을 선택하세요.</div>
          )}
          <SchoolExamPaper
            title={exam.title}
            config={exam.config}
            items={paperItems}
            previewWidth={previewWidth}
            hidden={viewTab !== "paper" || selectedQuestions.length === 0}
          />
        </div>
      )}

      <div className={`grid grid-cols-1 lg:grid-cols-4 gap-6 no-print ${viewTab === "paper" ? "hidden" : ""}`}>
        <div className="lg:col-span-1 space-y-4">
          <div className="bg-white border rounded-lg p-4 shadow-sm sticky top-20">
            <h3 className="font-bold text-gray-900 mb-4 flex items-center">
              <FileCheck className="w-5 h-5 mr-2 text-primary" /> 검수 현황
            </h3>
            
            <div className="space-y-4">
              <div>
                <div className="flex justify-between text-sm mb-1">
                  <span className="text-gray-500">승인 완료</span>
                  <span className="font-bold">{approvedCount} / {localQuestions.length}</span>
                </div>
                <div className="w-full bg-gray-200 rounded-full h-2">
                  <div className="bg-green-500 h-2 rounded-full transition-all" style={{ width: `${(approvedCount / (localQuestions.length || 1)) * 100}%` }}></div>
                </div>
              </div>

              <div>
                <div className="flex justify-between text-sm mb-1">
                  <span className="text-gray-500">배점 합계</span>
                  <span className={`font-bold ${totalScore !== targetScore ? 'text-amber-600' : 'text-primary'}`}>
                    {Math.round(totalScore * 10) / 10} / {targetScore}
                  </span>
                </div>
              </div>

              <div className="pt-4 border-t space-y-2">
                <div className="text-xs text-gray-500 mb-2 font-medium uppercase tracking-wider">문항 구성</div>
                <div className="text-sm flex justify-between">
                  <span className="text-gray-600">객관식</span>
                  <span className="font-medium">{localQuestions.filter(q => q.format === "multiple_choice").length}문항</span>
                </div>
                <div className="text-sm flex justify-between">
                  <span className="text-gray-600">주관식</span>
                  <span className="font-medium">{localQuestions.filter(q => q.format !== "multiple_choice").length}문항</span>
                </div>
              </div>
            </div>
          </div>
        </div>

        <div className="lg:col-span-3">
          <div className="mb-4 flex items-center justify-between bg-white border rounded-lg px-4 py-3 shadow-sm">
            <label className="flex items-center gap-3 cursor-pointer select-none">
              <Checkbox
                checked={allSelected}
                onCheckedChange={(v) => handleSelectAll(v === true)}
                className="h-5 w-5"
                aria-label="전체 선택"
              />
              <span className="font-semibold text-gray-900">{allSelected ? "전체 해제" : "전체 선택"}</span>
            </label>
            <div className="text-sm text-gray-600">
              <span className="font-bold text-primary">{selectedQuestions.length}</span> / {localQuestions.length}문항 선택
              <span className="ml-3 text-gray-400">|</span>
              <span className="ml-3">선택 배점 <span className="font-bold">{Math.round(selectedScore * 10) / 10}점</span></span>
            </div>
          </div>
          <div className="space-y-2">
            {localQuestions.map((q, idx) => (
              <EditableQuestionCard
                key={q.number}
                question={q}
                index={idx}
                total={localQuestions.length}
                selected={selectedNumbers.has(q.number)}
                onToggleSelect={(checked) => toggleSelect(q.number, checked)}
                onUpdate={handleUpdateQuestion}
                onMoveUp={() => handleMove(idx, 'up')}
                onMoveDown={() => handleMove(idx, 'down')}
                onDelete={() => handleDelete(idx)}
              />
            ))}
          </div>
        </div>
      </div>

      {/* Hidden Print Layouts */}
      {/* 1. Student Exam Layout */}
      <div id="print-student-exam" className="print-layout w-[794px] px-2 text-gray-900" style={{ display: "none" }}>
        <div className="pdf-block border-2 border-black mb-6">
          <div className="text-center py-3 border-b-2 border-black">
            <div className="text-xs tracking-widest text-gray-600 mb-1">
              {exam.config.schoolName} · {exam.config.grade}학년 {exam.config.semester}학기
            </div>
            <h1 className="text-[22px] font-black tracking-tight">{exam.title}</h1>
          </div>
          <div className="grid grid-cols-4 text-center text-[13px] divide-x divide-black border-b border-black">
            <div className="py-1.5"><span className="text-gray-500 mr-1">문항 수</span><strong>{selectedQuestions.length}문항</strong></div>
            <div className="py-1.5"><span className="text-gray-500 mr-1">총점</span><strong>{Math.round(selectedScore * 10) / 10}점</strong></div>
            <div className="py-1.5"><span className="text-gray-500 mr-1">시험 시간</span><strong>{exam.config.examMinutes}분</strong></div>
            <div className="py-1.5 text-gray-500">감독 확인 (인)</div>
          </div>
          <div className="grid grid-cols-3 text-[13px] divide-x divide-black">
            <div className="py-2 px-3">학년/반: <span className="inline-block w-20 border-b border-gray-400 align-baseline"></span></div>
            <div className="py-2 px-3">번호: <span className="inline-block w-20 border-b border-gray-400 align-baseline"></span></div>
            <div className="py-2 px-3">이름: <span className="inline-block w-24 border-b border-gray-400 align-baseline"></span></div>
          </div>
        </div>

        <div>
          {selectedQuestions.map((q, idx) => (
            <div key={q.number} className="grid grid-cols-[30px_1fr] gap-x-1 pb-8">
              <div className="pdf-block font-bold text-[16px] leading-[1.7]">{idx + 1}.</div>
              <div>
                <p className="pdf-block text-[15px] font-semibold leading-[1.7] mb-3">
                  {q.question} <span className="text-[13px] font-normal text-gray-500 whitespace-nowrap">[{q.points}점]</span>
                </p>

                {q.passage && (
                  <div className="mb-3 px-4 py-3 border border-gray-400 text-[14px] font-serif leading-[1.9]">
                    {(q.passage.split("\n")).map((line, li) => (
                      <p key={li} className="pdf-block whitespace-pre-wrap min-h-[1em]">{line}</p>
                    ))}
                  </div>
                )}

                {q.format === "multiple_choice" && q.choices && (
                  <div className="text-[14px] leading-[1.7]">
                    {q.choices.map((choice, i) => (
                      <div key={i} className="pdf-block grid grid-cols-[24px_1fr] gap-x-1 mb-1.5">
                        <span>{CIRCLE_NUMBERS[i] || `(${i + 1})`}</span>
                        <span>{choice}</span>
                      </div>
                    ))}
                  </div>
                )}

                {q.format !== "multiple_choice" && (
                  <div className="pdf-block mt-3 border border-gray-400">
                    <div className="text-[11px] text-gray-500 border-b border-gray-300 px-2 py-1">답안 작성란</div>
                    <div className="h-[110px]"></div>
                  </div>
                )}
              </div>
            </div>
          ))}
        </div>

        <div className="pdf-block text-center text-[12px] text-gray-500 border-t border-gray-400 pt-3 mt-2">
          — 수고하셨습니다 —
        </div>
      </div>

      {/* 2. Teacher Answers Layout */}
      <div id="print-teacher-exam" className="print-layout w-[794px] px-2 text-gray-900" style={{ display: "none" }}>
        <div className="pdf-block border-2 border-black mb-6">
          <div className="text-center py-3 border-b border-black">
            <div className="text-xs tracking-widest text-gray-600 mb-1">{exam.config.schoolName} · 교사용</div>
            <h1 className="text-[20px] font-black tracking-tight">{exam.title} — 정답 및 해설</h1>
          </div>
          <div className="text-center text-[13px] py-1.5">
            총 {selectedQuestions.length}문항 · {Math.round(selectedScore * 10) / 10}점
          </div>
        </div>

        {/* Quick answer table */}
        <div className="pdf-block mb-6">
          <div className="text-[13px] font-bold mb-2">빠른 정답표</div>
          <div className="grid grid-cols-5 border-t border-l border-gray-500 text-[13px]">
            {teacherItems.map(({ q, label }) => (
              <div key={q.number} className="border-r border-b border-gray-500 flex">
                <span className="w-14 shrink-0 bg-gray-100 border-r border-gray-400 text-center py-1 font-bold whitespace-nowrap">{label.replace(/번$/, "")}</span>
                <span className="flex-1 text-center py-1 px-1 truncate">{q.format === "multiple_choice" ? q.answer : "서술형"}</span>
              </div>
            ))}
          </div>
        </div>

        <div className="space-y-5">
          {teacherItems.map(({ q, label }) => (
            <div key={q.number} className="border border-gray-400">
              <div className="pdf-block flex gap-3 items-center px-3 py-2 bg-gray-100 border-b border-gray-400">
                <span className="font-black text-[15px]">{label}</span>
                <span className="text-[12px] text-gray-600">{q.category} · {q.points}점</span>
                <span className="font-bold text-red-600 text-[14px] ml-auto">정답: {q.answer}</span>
              </div>

              <div className="px-3 py-3 space-y-2.5 text-[13px] leading-[1.7]">
                <div className="pdf-block grid grid-cols-[52px_1fr] gap-x-2">
                  <strong className="text-gray-600">발문</strong>
                  <p className="font-medium">{q.question}</p>
                </div>

                <div className="pdf-block grid grid-cols-[52px_1fr] gap-x-2">
                  <strong className="text-gray-600">해설</strong>
                  <p>{q.explanation}</p>
                </div>

                {q.evidence && (
                  <div className="pdf-block grid grid-cols-[52px_1fr] gap-x-2">
                    <strong className="text-gray-600">근거</strong>
                    <p className="text-gray-700 italic">{q.evidence}</p>
                  </div>
                )}

                {(q.format === "essay" || q.format === "writing") && q.rubric && (
                  <div className="border border-gray-300 p-3 mt-1">
                    <strong className="pdf-block block text-gray-700 mb-2">서술형 채점 기준</strong>
                    <div className="pdf-block grid grid-cols-[70px_1fr] gap-x-2 mb-1.5">
                      <span className="text-gray-500">모범 답안</span>
                      <span className="font-medium text-blue-800">{q.rubric.modelAnswer}</span>
                    </div>
                    <div className="pdf-block grid grid-cols-[70px_1fr] gap-x-2 mb-1.5">
                      <span className="text-gray-500">필수 요소</span>
                      <span>{q.rubric.requiredElements.join(", ")}</span>
                    </div>
                    <ul className="mt-1 space-y-1">
                      {q.rubric.scoringRubric.map((r, i) => (
                        <li key={i} className="pdf-block grid grid-cols-[12px_1fr] gap-x-1">
                          <span>·</span>
                          <span>{r.condition} <strong>({r.score}점)</strong></span>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}

                {q.sourceReference && q.sourceType === "textbook" && (
                  <div className="pdf-block text-[11px] text-gray-500 pt-2 border-t border-gray-300">
                    <span className="font-bold mr-1">연계 정보:</span>
                    {q.sourceReference.lesson} | 문법: {q.sourceReference.grammarPoints.join(", ")} | 어휘: {q.sourceReference.vocabularyPoints.join(", ")}
                  </div>
                )}
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
