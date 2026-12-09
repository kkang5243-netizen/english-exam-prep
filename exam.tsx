import { useState } from "react";
import {
  useListWorksheets,
  useGenerateExam,
  useSaveExam,
  getListExamsQueryKey,
} from "@workspace/api-client-react";
import type { GeneratedExam, GenerateExamInputExamType } from "@workspace/api-client-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Checkbox } from "@/components/ui/checkbox";
import { Label } from "@/components/ui/label";
import { useToast } from "@/hooks/use-toast";
import { useQueryClient } from "@tanstack/react-query";
import { ExamResult } from "@/components/exam-result";
import { Sparkles, Loader2, Printer, FileDown, ClipboardList, BookCheck, Save, Check } from "lucide-react";
import { format } from "date-fns";
import { renderElementToPdf } from "@/lib/pdf";
import { jsPDF, html2canvas } from "@/lib/pdf-runtime";

const EXAM_TYPES = ["중간고사", "기말고사"] as const;
const QUESTION_COUNTS = [10, 15, 20, 25, 30] as const;
const QUESTION_MODES = [
  { value: "mixed", label: "객관식 + 서술형" },
  { value: "objective_only", label: "객관식만" },
  { value: "writing_only", label: "서술형만" },
] as const;
type QuestionMode = (typeof QUESTION_MODES)[number]["value"];

const GRAMMAR_TOPICS = [
  "to부정사 명사적 용법",
  "to부정사 형용사적 용법",
  "to부정사 부사적 용법",
  "동명사",
  "현재완료",
  "과거시제 vs 현재완료",
  "수동태 (be + p.p.)",
  "비교급·최상급",
  "원급 비교 (as ~ as)",
  "관계대명사 (who/which/that)",
  "접속사 (when/because/if/that)",
  "사역동사·지각동사",
  "현재분사·과거분사",
  "간접의문문",
  "4형식·5형식 문장",
  "가주어 it",
  "so ~ that / too ~ to",
  "의문사 + to부정사",
] as const;

export function Exam() {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const { data: worksheets, isLoading: isListLoading } = useListWorksheets();
  const generateExam = useGenerateExam();
  const saveExam = useSaveExam();
  const [savedExamId, setSavedExamId] = useState<number | null>(null);

  const [selectedIds, setSelectedIds] = useState<number[]>([]);
  const [examType, setExamType] = useState<(typeof EXAM_TYPES)[number]>("중간고사");
  const [totalQuestions, setTotalQuestions] = useState<number>(20);
  const [questionMode, setQuestionMode] = useState<QuestionMode>("mixed");
  const [selectedGrammar, setSelectedGrammar] = useState<string[]>([]);
  const [customGrammar, setCustomGrammar] = useState("");
  const [title, setTitle] = useState("");
  const [generated, setGenerated] = useState<GeneratedExam | null>(null);
  const [isPdfLoading, setIsPdfLoading] = useState(false);

  const toggleId = (id: number) => {
    setSelectedIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  };

  const toggleGrammar = (topic: string) => {
    setSelectedGrammar((prev) =>
      prev.includes(topic) ? prev.filter((x) => x !== topic) : [...prev, topic]
    );
  };

  const collectGrammarPoints = () => {
    const custom = customGrammar
      .split(/[,\n]/)
      .map((s) => s.trim())
      .filter((s) => s.length > 0);
    return Array.from(new Set([...selectedGrammar, ...custom]));
  };

  const defaultTitle = () => {
    const now = format(new Date(), "yyyy년 MM월");
    return `${now} ${examType} 대비 모의고사`;
  };

  const handleGenerate = () => {
    if (selectedIds.length === 0) {
      toast({ title: "워크시트를 선택해주세요", description: "시험 범위로 사용할 워크시트를 1개 이상 선택하세요.", variant: "destructive" });
      return;
    }
    const finalTitle = title.trim() || defaultTitle();
    generateExam.mutate(
      {
        data: {
          title: finalTitle,
          examType: examType as GenerateExamInputExamType,
          worksheetIds: selectedIds,
          totalQuestions,
          includeWriting: questionMode !== "objective_only",
          questionMode,
          grammarPoints: collectGrammarPoints(),
        },
      },
      {
        onSuccess: (data) => {
          setGenerated(data);
          setSavedExamId(null);
          toast({ title: "모의고사 생성 완료", description: `${data.questions.length}문항이 생성되었습니다.` });
        },
        onError: (err) => {
          const serverMsg =
            err && typeof err === "object" && "error" in err && typeof (err as { error?: unknown }).error === "string"
              ? (err as { error: string }).error
              : "모의고사를 생성하는 중 오류가 발생했습니다.";
          toast({ title: "오류 발생", description: serverMsg, variant: "destructive" });
        },
      }
    );
  };

  const handleSaveExam = () => {
    if (!generated) return;
    saveExam.mutate(
      {
        data: {
          title: generated.title,
          examType: generated.examType,
          questions: generated.questions,
        },
      },
      {
        onSuccess: (data) => {
          setSavedExamId(data.id);
          queryClient.invalidateQueries({ queryKey: getListExamsQueryKey() });
          toast({ title: "시험지 저장 완료", description: "저장된 시험지에서 다시 열어 채점할 수 있습니다." });
        },
        onError: () => {
          toast({ title: "저장 실패", description: "시험지를 저장하는 중 오류가 발생했습니다.", variant: "destructive" });
        },
      }
    );
  };

  const handlePrint = () => window.print();

  const handleSavePdf = async () => {
    const examEl = document.getElementById("print-exam") as HTMLElement | null;
    const answersEl = document.getElementById("print-exam-answers") as HTMLElement | null;
    if (!examEl || !answersEl || !generated) return;

    setIsPdfLoading(true);
    try {
      await renderElementToPdf(examEl, `${generated.title}_시험지.pdf`, { jsPDF, html2canvas });
      await renderElementToPdf(answersEl, `${generated.title}_정답지.pdf`, { jsPDF, html2canvas });
    } catch (err) {
      console.error("PDF generation failed:", err);
      window.alert("PDF 생성 중 오류가 발생했습니다. 인쇄하기 버튼을 사용해 'PDF로 저장' 옵션을 선택하시면 됩니다.");
    } finally {
      setIsPdfLoading(false);
    }
  };

  return (
    <div className="container mx-auto px-4 py-8 max-w-6xl">
      <div className="mb-8 no-print">
        <h1 className="text-3xl font-bold tracking-tight text-gray-900">모의고사 만들기</h1>
        <p className="text-gray-500 mt-2">저장된 워크시트를 시험 범위로 골라 중간·기말고사 대비 기출 유형 시험지를 자동으로 만듭니다.</p>
      </div>

      <div className="grid gap-8 grid-cols-1 lg:grid-cols-12">
        <div className={`${generated ? "lg:col-span-4" : "lg:col-span-12"} transition-all duration-300 no-print`}>
          <Card className="shadow-sm">
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <ClipboardList className="h-5 w-5 text-primary" />
                시험 설정
              </CardTitle>
              <CardDescription>시험 범위와 유형을 선택하세요.</CardDescription>
            </CardHeader>
            <CardContent className="space-y-6">
              <div className="space-y-2">
                <Label>시험 제목</Label>
                <Input
                  placeholder={defaultTitle()}
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                />
              </div>

              <div className="space-y-2">
                <Label>시험 종류</Label>
                <div className="grid grid-cols-2 gap-2">
                  {EXAM_TYPES.map((t) => (
                    <Button
                      key={t}
                      type="button"
                      variant={examType === t ? "default" : "outline"}
                      onClick={() => setExamType(t)}
                    >
                      {t}
                    </Button>
                  ))}
                </div>
              </div>

              <div className="space-y-2">
                <Label>문항 수</Label>
                <div className="flex flex-wrap gap-2">
                  {QUESTION_COUNTS.map((n) => (
                    <Button
                      key={n}
                      type="button"
                      size="sm"
                      variant={totalQuestions === n ? "default" : "outline"}
                      onClick={() => setTotalQuestions(n)}
                    >
                      {n}문항
                    </Button>
                  ))}
                </div>
              </div>

              <div className="space-y-2">
                <Label>출제 유형</Label>
                <div className="grid grid-cols-3 gap-2">
                  {QUESTION_MODES.map((m) => (
                    <Button
                      key={m.value}
                      type="button"
                      size="sm"
                      variant={questionMode === m.value ? "default" : "outline"}
                      onClick={() => setQuestionMode(m.value)}
                    >
                      {m.label}
                    </Button>
                  ))}
                </div>
              </div>

              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <Label>문법 포인트 (선택)</Label>
                  <span className="text-xs text-gray-400">{collectGrammarPoints().length}개 선택됨</span>
                </div>
                <p className="text-xs text-gray-400">
                  체크한 중2 문법이 어법·서술형 문항에 반영됩니다.
                </p>
                <div className="flex flex-wrap gap-1.5">
                  {GRAMMAR_TOPICS.map((g) => {
                    const active = selectedGrammar.includes(g);
                    return (
                      <button
                        key={g}
                        type="button"
                        onClick={() => toggleGrammar(g)}
                        className={`rounded-full border px-3 py-1 text-xs transition-colors ${
                          active
                            ? "border-primary bg-primary text-primary-foreground"
                            : "border-gray-200 bg-white text-gray-600 hover:bg-gray-50"
                        }`}
                      >
                        {g}
                      </button>
                    );
                  })}
                </div>
                <Input
                  placeholder="직접 입력 (쉼표로 구분, 예: 분사구문, 가정법 과거)"
                  value={customGrammar}
                  onChange={(e) => setCustomGrammar(e.target.value)}
                  className="mt-1"
                />
              </div>

              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <Label>시험 범위 (워크시트 선택)</Label>
                  <span className="text-xs text-gray-400">{selectedIds.length}개 선택됨</span>
                </div>
                <div className="border rounded-md max-h-72 overflow-y-auto divide-y">
                  {isListLoading ? (
                    <div className="p-6 flex justify-center">
                      <Loader2 className="h-5 w-5 animate-spin text-primary" />
                    </div>
                  ) : worksheets && worksheets.length > 0 ? (
                    worksheets.map((w) => (
                      <label
                        key={w.id}
                        className="flex items-start gap-3 p-3 hover:bg-gray-50 cursor-pointer"
                      >
                        <Checkbox
                          checked={selectedIds.includes(w.id)}
                          onCheckedChange={() => toggleId(w.id)}
                          className="mt-0.5"
                        />
                        <div className="flex-1 min-w-0">
                          <p className="text-sm font-medium text-gray-900 truncate">{w.title}</p>
                          <p className="text-xs text-gray-400">
                            #{w.id} · {format(new Date(w.createdAt), "yyyy.MM.dd HH:mm")}
                          </p>
                        </div>
                      </label>
                    ))
                  ) : (
                    <div className="p-6 text-center text-sm text-gray-500">
                      저장된 워크시트가 없습니다. 먼저 워크시트를 생성·저장하세요.
                    </div>
                  )}
                </div>
              </div>

              <Button className="w-full" onClick={handleGenerate} disabled={generateExam.isPending}>
                {generateExam.isPending ? (
                  <>
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                    모의고사 생성 중...
                  </>
                ) : (
                  <>
                    <Sparkles className="mr-2 h-4 w-4" />
                    모의고사 생성
                  </>
                )}
              </Button>
            </CardContent>
          </Card>
        </div>

        {generated && (
          <div className="lg:col-span-8 animate-in fade-in slide-in-from-bottom-4 duration-500">
            <div className="flex items-center justify-between mb-4 no-print">
              <h2 className="text-xl font-bold text-gray-900 flex items-center gap-2">
                <BookCheck className="h-5 w-5 text-primary" />
                생성된 시험지
              </h2>
              <div className="flex items-center gap-3">
                <Button
                  variant={savedExamId ? "outline" : "secondary"}
                  onClick={handleSaveExam}
                  disabled={saveExam.isPending || savedExamId !== null}
                >
                  {saveExam.isPending ? (
                    <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                  ) : savedExamId ? (
                    <Check className="h-4 w-4 mr-2 text-green-600" />
                  ) : (
                    <Save className="h-4 w-4 mr-2" />
                  )}
                  {savedExamId ? "저장됨" : "시험지 저장"}
                </Button>
                <Button variant="outline" onClick={handlePrint} disabled={isPdfLoading}>
                  <Printer className="h-4 w-4 mr-2" />
                  인쇄하기
                </Button>
                <Button onClick={handleSavePdf} disabled={isPdfLoading}>
                  {isPdfLoading ? <Loader2 className="h-4 w-4 mr-2 animate-spin" /> : <FileDown className="h-4 w-4 mr-2" />}
                  {isPdfLoading ? "PDF 생성 중..." : "PDF 저장 (시험지 + 정답지)"}
                </Button>
              </div>
            </div>

            <ExamResult title={generated.title} examType={generated.examType} questions={generated.questions} />
          </div>
        )}
      </div>
    </div>
  );
}
