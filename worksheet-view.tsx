import { useState } from "react";
import { useRoute, Link } from "wouter";
import { useGetWorksheet, getGetWorksheetQueryKey, useGenerateWorksheetStudyContent, useAddWorksheetSyntaxForms, useAddWorksheetSyntaxStudy, useGenerateWorksheetReadingWorkbook, useGenerateEssayWorkbook, useGenerateVocabGrammar, useGenerateWordRelations, useGenerateHardExam, getListWorksheetsQueryKey, getGetWorksheetStatsQueryKey } from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { WorksheetResult, type PrintSections } from "@/components/worksheet-result";
import { Loader2, ArrowLeft, Printer, FileDown, KeyRound } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { downloadWorksheetPdf } from "@/lib/worksheet-pdf";
import { useToast } from "@/hooks/use-toast";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { RenameWorksheet } from "@/components/rename-worksheet";
import { folderHref } from "@/lib/folders";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
const SECTION_LABELS: { key: keyof PrintSections; label: string; desc: string }[] = [
  { key: "passage", label: "원문 지문", desc: "학생이 참고할 전체 영어 본문" },
  { key: "chunking", label: "1. 끊어읽기", desc: "문장별 영어 청크와 한국어 해석" },
  { key: "vocabulary", label: "2. 단어장", desc: "단어·품사·한국어 뜻·영영 뜻풀이·유의어·반의어·본문 예문을 한 표로" },
  { key: "wordTests", label: "2-2. 단어 시험지", desc: "A 영영 · B 영한 · C 한영 · D 유의어 · E 반의어 · F 본문 바꿔 쓰기 (이름·날짜·점수 칸), 정답은 정답지에" },
  { key: "grammar", label: "3. 핵심 문법 요약", desc: "문법 정리 카드" },
  { key: "chunkingPractice", label: "4. 끊어읽기 및 해석 빈칸연습", desc: "한국어 해석을 보고 영어 청크 완성" },
  { key: "syntax", label: "5. 구문독해", desc: "문장 구조·직역·자연스러운 해석" },
  { key: "syntaxLabeled", label: "5-2. 구문독해 (성분 표시형)", desc: "문장마다 문법 학습(기본 원칙·이 문장에서는·암기 포인트) 포함 · 문장 바로 아래에 S·V·O·I.O·D.O·C·O.C·M 약자와 문법 형태(to부정사·전치사구 등) 표시 + 해석" },
  { key: "exam", label: "9. 시험지", desc: "한국어 뜻 보고 영어 단어 쓰기 + 객관식 20·서술형 5 (최상 난이도로 바꾼 경우 최상), 정답은 정답지에" },
  { key: "audio", label: "10. 듣기", desc: "듣기 문장과 한국어 해석 (음원은 별도 재생)" },
  { key: "answers", label: "11. 정답지", desc: "단어·시험·단어 시험지(A~F)·문법 20문제 정답 및 해설" },
  { key: "syntaxPractice", label: "13. 구문독해 연습 시험지", desc: "같은 문장으로 1~5형식 판단 + S·V·O·C·M 분리·빈칸 연습" },
  { key: "grammarQuiz", label: "18. 지문 문법 20문제", desc: "문장 형식 구별 + 지문 문법 응용 · 객관식 14 + 서술형 6, 정답·해설은 정답지에" },
];
const VG_KEYS: (keyof PrintSections)[] = ["wordStudy", "wordTests", "grammarQuiz"];

export function WorksheetView() {
  const [, params] = useRoute("/worksheets/:id");
  const id = params?.id ? parseInt(params.id, 10) : 0;
  const [printDialogOpen, setPrintDialogOpen] = useState(false);
  const [printDialogTab, setPrintDialogTab] = useState<"pdf" | "print">("pdf");
  const [printTarget, setPrintTarget] = useState<"worksheet" | "answers">("worksheet");
  const [pdfTarget, setPdfTarget] = useState<"worksheet" | "answers" | null>(null);
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const generateStudy = useGenerateWorksheetStudyContent();
  const addSyntaxForms = useAddWorksheetSyntaxForms();
  const addSyntaxStudy = useAddWorksheetSyntaxStudy();
  const generateWorkbook = useGenerateWorksheetReadingWorkbook();
  const generateEssay = useGenerateEssayWorkbook();
  const generateVocabGrammar = useGenerateVocabGrammar();
  const generateWordRelations = useGenerateWordRelations();
  const generateHardExam = useGenerateHardExam();
  const isPdfSaving = pdfTarget !== null;
  const [printSections, setPrintSections] = useState<PrintSections>({
    passage: true,
    chunking: false,
    vocabulary: false,
    grammar: false,
    chunkingPractice: false,
    syntax: false,
    syntaxLabeled: false,
    syntaxPractice: false,
    reading: false,
    discussion: false,
    writing: false,
    exam: true,
    audio: false,
    answers: false,
    writingAnswers: false,
    essay: false,
    essayAnswers: false,
    wordStudy: false,
    wordTests: false,
    grammarQuiz: false,
    wordRelations: false,
  });

  const { data: worksheet, isLoading } = useGetWorksheet(id, {
    query: { enabled: !!id, queryKey: getGetWorksheetQueryKey(id) }
  });

  const hasRelations = !!worksheet?.vocabGrammar?.words.some((w) => (w.synonyms?.length ?? 0) > 0 || (w.antonyms?.length ?? 0) > 0);
  const selectedCount = (Object.keys(printSections) as (keyof PrintSections)[])
    .filter((k) => printSections[k] && (k !== "essayAnswers" || !!worksheet?.essayWorkbook) && (!VG_KEYS.includes(k) || !!worksheet?.vocabGrammar)).length;

  const addStudyContent = () => {
    if (generateStudy.isPending || isPdfSaving) return;
    generateStudy.mutate({ id }, {
      onSuccess: (updated) => {
        queryClient.setQueryData(getGetWorksheetQueryKey(id), updated);
        void queryClient.invalidateQueries({ queryKey: getListWorksheetsQueryKey() });
        void queryClient.invalidateQueries({ queryKey: getGetWorksheetStatsQueryKey() });
        toast({ title: "자료 추가 완료", description: "단어장과 구문독해를 저장했습니다. 영어 단어 쓰기 시험에도 모두 반영되었습니다." });
      },
      onError: (error) => {
        const message = typeof error === "object" && error !== null && "data" in error
          ? (error as { data?: { error?: string } }).data?.error : undefined;
        toast({ title: "자료 생성 실패", description: message || "다시 시도해주세요.", variant: "destructive" });
      },
    });
  };

  const addSyntaxFormsToWorksheet = () => {
    if (addSyntaxForms.isPending || isPdfSaving) return;
    addSyntaxForms.mutate({ id }, {
      onSuccess: (updated) => {
        queryClient.setQueryData(getGetWorksheetQueryKey(id), updated);
        toast({ title: "문법 형태 추가 완료", description: "기존 구문 분석은 그대로 두고 to부정사·전치사구 등 형태를 추가했습니다." });
      },
      onError: (error) => {
        const message = typeof error === "object" && error !== null && "data" in error
          ? (error as { data?: { error?: string } }).data?.error : undefined;
        toast({ title: "문법 형태 추가 실패", description: message || "잠시 후 다시 시도해주세요.", variant: "destructive" });
      },
    });
  };

  const addSyntaxStudyToWorksheet = () => {
    if (addSyntaxStudy.isPending || isPdfSaving) return;
    addSyntaxStudy.mutate({ id }, {
      onSuccess: (updated) => {
        queryClient.setQueryData(getGetWorksheetQueryKey(id), updated);
        toast({ title: "문법 학습 추가 완료", description: "5-2번 문장마다 기본 원칙·이 문장에서는·암기 포인트를 넣었습니다." });
      },
      onError: (error) => {
        const message = typeof error === "object" && error !== null && "data" in error
          ? (error as { data?: { error?: string } }).data?.error : undefined;
        toast({ title: "문법 학습 추가 실패", description: message || "잠시 후 다시 시도해주세요.", variant: "destructive" });
      },
    });
  };

  const addReadingWorkbook = () => {
    if (generateWorkbook.isPending || isPdfSaving) return;
    generateWorkbook.mutate({ id }, {
      onSuccess: (updated) => {
        queryClient.setQueryData(getGetWorksheetQueryKey(id), updated);
        void queryClient.invalidateQueries({ queryKey: getListWorksheetsQueryKey() });
        toast({ title: "독해·서술형 자료 저장 완료", description: "서술형 4문항의 예시 답안과 채점 핵심을 정답지에 저장했습니다. 기존 독해 자료는 유지됩니다." });
      },
      onError: (error) => {
        const message = typeof error === "object" && error !== null && "data" in error
          ? (error as { data?: { error?: string } }).data?.error : undefined;
        toast({ title: "자료 생성 실패", description: message || "잠시 후 다시 시도해주세요.", variant: "destructive" });
      },
    });
  };

  const addEssayWorkbook = () => {
    if (!worksheet || worksheet.essayWorkbook || generateEssay.isPending || isPdfSaving) return;
    const targetId = id;
    generateEssay.mutate({ data: { title: worksheet.title, passage: worksheet.passage, worksheetId: targetId } }, {
      onSuccess: async (essay) => {
        await queryClient.cancelQueries({ queryKey: getGetWorksheetQueryKey(targetId), exact: true });
        queryClient.setQueryData(getGetWorksheetQueryKey(targetId), (old: typeof worksheet | undefined) =>
          old ? { ...old, essayWorkbook: essay } : old);
        toast({ title: "에세이 모범답안 생성 완료", description: "15번 탭에 저장했습니다. 다른 자료는 그대로 유지됩니다." });
      },
      onError: (error) => {
        const message = typeof error === "object" && error !== null && "data" in error
          ? (error as { data?: { error?: string } }).data?.error : undefined;
        toast({ title: "모범답안 생성 실패", description: message || "잠시 후 다시 시도해주세요.", variant: "destructive" });
      },
    });
  };

  const addVocabGrammar = () => {
    if (!worksheet || worksheet.vocabGrammar || generateVocabGrammar.isPending || isPdfSaving) return;
    const targetId = id;
    generateVocabGrammar.mutate({ data: { title: worksheet.title, passage: worksheet.passage, worksheetId: targetId } }, {
      onSuccess: async (result) => {
        await queryClient.cancelQueries({ queryKey: getGetWorksheetQueryKey(targetId), exact: true });
        queryClient.setQueryData(getGetWorksheetQueryKey(targetId), (old: typeof worksheet | undefined) =>
          old ? { ...old, vocabGrammar: result } : old);
        toast({ title: "영영 단어장·문법 20문제 완성", description: "2번 단어장, 2-2번 단어 시험지, 18번 문법 20문제에 저장했습니다." });
      },
      onError: (error) => {
        const message = typeof error === "object" && error !== null && "data" in error
          ? (error as { data?: { error?: string } }).data?.error : undefined;
        toast({ title: "만들지 못했습니다", description: message || "잠시 후 다시 시도해주세요.", variant: "destructive" });
      },
    });
  };

  const addWordRelations = () => {
    if (!worksheet || !worksheet.vocabGrammar || hasRelations || generateWordRelations.isPending || isPdfSaving) return;
    const targetId = id;
    generateWordRelations.mutate({ data: { worksheetId: targetId } }, {
      onSuccess: async (result) => {
        await queryClient.cancelQueries({ queryKey: getGetWorksheetQueryKey(targetId), exact: true });
        queryClient.setQueryData(getGetWorksheetQueryKey(targetId), (old: typeof worksheet | undefined) =>
          old && old.vocabGrammar ? { ...old, vocabGrammar: { ...old.vocabGrammar, words: result.words } } : old);
        toast({ title: "유의어·반의어 추가 완료", description: "2번 단어장과 2-2번 단어 시험지에 넣었습니다. 정답은 정답지에 들어가요." });
      },
      onError: (error) => {
        const message = typeof error === "object" && error !== null && "data" in error
          ? (error as { data?: { error?: string } }).data?.error : undefined;
        toast({ title: "만들지 못했습니다", description: message || "잠시 후 다시 시도해주세요.", variant: "destructive" });
      },
    });
  };

  const makeHardExam = () => {
    if (!worksheet || generateHardExam.isPending || isPdfSaving) return;
    const already = worksheet.questions.length > 0 && worksheet.questions.every((q) => q.level === "최상");
    if (!window.confirm(already ? "9번 시험지를 새 최상 난이도 문제로 다시 만들까요? 지금 문제는 사라져요." : "9번 시험지 25문항을 최상 난이도 문제로 바꿀까요? 지금 문제는 사라져요.")) return;
    const targetId = id;
    generateHardExam.mutate({ id: targetId }, {
      onSuccess: async (result) => {
        await queryClient.cancelQueries({ queryKey: getGetWorksheetQueryKey(targetId), exact: true });
        queryClient.setQueryData(getGetWorksheetQueryKey(targetId), (old: typeof worksheet | undefined) =>
          old ? { ...old, questions: result.questions } : old);
        toast({ title: "최상 난이도 시험지 완성", description: "9번 시험지와 정답지에 저장했습니다." });
      },
      onError: (error) => {
        const message = typeof error === "object" && error !== null && "data" in error
          ? (error as { data?: { error?: string } }).data?.error : undefined;
        toast({ title: "만들지 못했습니다", description: message || "잠시 후 다시 시도해주세요.", variant: "destructive" });
      },
    });
  };

  const triggerPrint = (target: "worksheet" | "answers") => {
    if (isPdfSaving) return;
    setPrintTarget(target);
    setPrintDialogOpen(false);
    // Let React commit the print target / section classes before opening the dialog
    setTimeout(() => window.print(), 150);
  };

  const openPrintDialog = (tab: "pdf" | "print") => {
    setPrintDialogTab(tab);
    setPrintDialogOpen(true);
  };

  const savePdf = async (target: "worksheet" | "answers") => {
    if (!worksheet || isPdfSaving) return;
    setPdfTarget(target);
    try {
      const source = document.getElementById(target === "worksheet" ? "print-worksheet" : "print-answers");
      if (!source) throw new Error("PDF 출력 영역을 찾을 수 없습니다.");
      const title = worksheet.title.replace(/[\\/:*?"<>|]/g, "_").slice(0, 100) || "워크시트";
      await downloadWorksheetPdf(source, `${title}_${target === "worksheet" ? "학습지" : "정답지"}.pdf`);
      setPrintDialogOpen(false);
      toast({ title: "PDF 다운로드 완료", description: "인쇄 없이 PDF 파일을 다운로드했습니다." });
    } catch (error) {
      toast({
        title: "PDF 저장 실패",
        description: error instanceof Error ? error.message : "PDF 파일을 만들지 못했습니다. 다시 시도해주세요.",
        variant: "destructive",
      });
    } finally {
      setPdfTarget(null);
    }
  };

  if (isLoading) {
    return (
      <div className="flex h-[calc(100vh-4rem)] items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </div>
    );
  }

  if (!worksheet) {
    return (
      <div className="container mx-auto px-4 py-16 text-center">
        <h2 className="text-2xl font-bold text-gray-900 mb-4">워크시트를 찾을 수 없습니다</h2>
        <Link href="/worksheets">
          <Button variant="outline">목록으로 돌아가기</Button>
        </Link>
      </div>
    );
  }

  return (
    <div className="container mx-auto px-4 py-8 max-w-5xl">
      <div className="flex items-center justify-between mb-6 no-print">
        <Link href={folderHref(worksheet.folderId)} data-testid="link-back-folder" className="text-gray-500 hover:text-gray-900 flex items-center gap-2 text-sm font-medium transition-colors">
          <ArrowLeft className="h-4 w-4" />
          목록으로 돌아가기
        </Link>
        <div className="flex flex-wrap items-center justify-end gap-3">
          <RenameWorksheet id={id} title={worksheet.title} classification={worksheet.classification ?? null} folderId={worksheet.folderId ?? null} />
          <Button variant="outline" disabled={isPdfSaving} onClick={() => openPrintDialog("print")}>
            <Printer className="h-4 w-4 mr-2" />
            인쇄
          </Button>
          <Button disabled={isPdfSaving} onClick={() => openPrintDialog("pdf")}>
            <FileDown className="h-4 w-4 mr-2" />
            PDF 저장
          </Button>
          <Dialog open={printDialogOpen} onOpenChange={setPrintDialogOpen}>
            <DialogContent className="sm:max-w-md max-h-[90vh] overflow-y-auto">
              <DialogHeader>
                <DialogTitle>출력 항목 선택</DialogTitle>
                <DialogDescription>저장하거나 인쇄할 학습 자료를 선택하세요.</DialogDescription>
              </DialogHeader>
              <Tabs value={printDialogTab} onValueChange={(value) => setPrintDialogTab(value as "pdf" | "print")}>
                <TabsList className="grid w-full grid-cols-2">
                  <TabsTrigger value="pdf">
                    <FileDown className="mr-2 h-4 w-4" />
                    PDF 저장
                  </TabsTrigger>
                  <TabsTrigger value="print">
                    <Printer className="mr-2 h-4 w-4" />
                    인쇄
                  </TabsTrigger>
                </TabsList>
                <div className="max-h-[45vh] space-y-3 overflow-y-auto py-3">
                  {SECTION_LABELS.map(({ key, label, desc }) => (
                    <label
                      key={key}
                      className="flex cursor-pointer items-start gap-3 rounded-md border p-3 transition-colors hover:bg-gray-50"
                    >
                      <Checkbox
                         disabled={isPdfSaving || (key === "vocabulary" && !worksheet.vocabulary.length) || ((key === "syntax" || key === "syntaxLabeled" || key === "syntaxPractice") && !worksheet.syntax.length) || (key === "reading" && !worksheet.readingWorkbook) || (key === "essayAnswers" && !worksheet.essayWorkbook) || (VG_KEYS.includes(key) && !worksheet.vocabGrammar) || false}
                        data-testid={`checkbox-print-${key}`}
                        checked={!!printSections[key] && (key !== "essayAnswers" || !!worksheet.essayWorkbook) && (!VG_KEYS.includes(key) || !!worksheet.vocabGrammar) }
                        onCheckedChange={(checked) =>
                          setPrintSections((prev) => ({ ...prev, [key]: checked === true }))
                        }
                        className="mt-0.5"
                      />
                      <span className="flex-1">
                        <span className="block text-sm font-semibold text-gray-900">{label}</span>
                        <span className="block text-xs text-gray-500">{desc}</span>
                      </span>
                    </label>
                  ))}
                </div>
                <TabsContent value="pdf">
                  <p className="mb-3 rounded-md bg-blue-50 p-3 text-xs leading-relaxed text-blue-900">
                    인쇄 창을 열지 않고 선택한 자료를 <strong>PDF 파일로 바로 다운로드</strong>합니다.
                  </p>
                  <DialogFooter className="flex-col gap-2 sm:flex-col">
                    <Button className="w-full" disabled={selectedCount === 0 || isPdfSaving} onClick={() => void savePdf("worksheet")}>
                      {pdfTarget === "worksheet" ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <FileDown className="mr-2 h-4 w-4" />}
                      {pdfTarget === "worksheet" ? "PDF 생성 중..." : `선택 항목 PDF 다운로드 (${selectedCount}개)`}
                    </Button>
                    <Button variant="outline" className="w-full" disabled={isPdfSaving} onClick={() => void savePdf("answers")}>
                      {pdfTarget === "answers" ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <KeyRound className="mr-2 h-4 w-4" />}
                      {pdfTarget === "answers" ? "PDF 생성 중..." : "정답 PDF 다운로드 (교사용)"}
                    </Button>
                  </DialogFooter>
                </TabsContent>
                <TabsContent value="print">
                  <p className="mb-3 rounded-md bg-gray-50 p-3 text-xs leading-relaxed text-gray-700">
                    선택한 학습 자료를 프린터로 출력합니다. 프린터 선택은 다음 창에서 할 수 있습니다.
                  </p>
                  <DialogFooter className="flex-col gap-2 sm:flex-col">
                    <Button className="w-full" disabled={selectedCount === 0 || isPdfSaving} onClick={() => triggerPrint("worksheet")}>
                      <Printer className="mr-2 h-4 w-4" />
                      선택 항목 인쇄 ({selectedCount}개)
                    </Button>
                    <Button variant="outline" className="w-full" disabled={isPdfSaving} onClick={() => triggerPrint("answers")}>
                      <KeyRound className="mr-2 h-4 w-4" />
                      정답지만 인쇄 (교사용)
                    </Button>
                  </DialogFooter>
                </TabsContent>
              </Tabs>
            </DialogContent>
          </Dialog>
        </div>
      </div>

      <WorksheetResult
        worksheetId={id}
        title={worksheet.title}
        passage={worksheet.passage}
        chunking={worksheet.chunking}
        grammar={worksheet.grammar}
        vocabulary={worksheet.vocabulary}
        syntax={worksheet.syntax}
        readingWorkbook={worksheet.readingWorkbook}
        onGenerateWorkbook={addReadingWorkbook}
        isGeneratingWorkbook={generateWorkbook.isPending}
        essayWorkbook={worksheet.essayWorkbook ?? null}
        onGenerateEssay={addEssayWorkbook}
        isGeneratingEssay={generateEssay.isPending}
        questions={worksheet.questions}
        vocabGrammar={worksheet.vocabGrammar ?? null}
        onGenerateVocabGrammar={addVocabGrammar}
        isGeneratingVocabGrammar={generateVocabGrammar.isPending}
        onGenerateWordRelations={addWordRelations}
        onMakeHardExam={makeHardExam}
        isMakingHardExam={generateHardExam.isPending}
        isGeneratingWordRelations={generateWordRelations.isPending}
        onGenerateStudy={addStudyContent}
        isGeneratingStudy={generateStudy.isPending}
        onAddSyntaxForms={addSyntaxFormsToWorksheet}
        isAddingSyntaxForms={addSyntaxForms.isPending}
        onAddSyntaxStudy={addSyntaxStudyToWorksheet}
        isAddingSyntaxStudy={addSyntaxStudy.isPending}
        printTarget={printTarget}
        printSections={printSections}
      />
    </div>
  );
}
