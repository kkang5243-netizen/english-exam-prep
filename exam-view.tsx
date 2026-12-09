import { useState } from "react";
import { useRoute, Link } from "wouter";
import { useGetExam, getGetExamQueryKey } from "@workspace/api-client-react";
import { Button } from "@/components/ui/button";
import { useToast } from "@/hooks/use-toast";
import { ExamResult } from "@/components/exam-result";
import { ArrowLeft, Loader2, Printer, FileDown, BookCheck } from "lucide-react";
import { renderElementToPdf } from "@/lib/pdf";
import { jsPDF, html2canvas } from "@/lib/pdf-runtime";

export function ExamView() {
  const [, params] = useRoute("/exams/:id");
  const id = params?.id ? Number(params.id) : NaN;
  const { toast } = useToast();
  const { data: exam, isLoading, isError } = useGetExam(id, {
    query: { enabled: Number.isFinite(id), queryKey: getGetExamQueryKey(id) },
  });
  const [isPdfLoading, setIsPdfLoading] = useState(false);

  const handlePrint = () => window.print();

  const handleSavePdf = async () => {
    const examEl = document.getElementById("print-exam") as HTMLElement | null;
    const answersEl = document.getElementById("print-exam-answers") as HTMLElement | null;
    if (!examEl || !answersEl || !exam) return;

    setIsPdfLoading(true);
    try {
      await renderElementToPdf(examEl, `${exam.title}_시험지.pdf`, { jsPDF, html2canvas });
      await renderElementToPdf(answersEl, `${exam.title}_정답지.pdf`, { jsPDF, html2canvas });
      toast({ title: "PDF 저장 완료", description: "시험지와 정답지가 저장되었습니다." });
    } catch {
      toast({ title: "PDF 저장 실패", description: "PDF를 생성하는 중 오류가 발생했습니다.", variant: "destructive" });
    } finally {
      setIsPdfLoading(false);
    }
  };

  if (isLoading) {
    return (
      <div className="flex h-[calc(100vh-4rem)] items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </div>
    );
  }

  if (isError || !exam) {
    return (
      <div className="container mx-auto px-4 py-24 max-w-3xl text-center">
        <BookCheck className="h-12 w-12 mx-auto text-gray-300 mb-4" />
        <h3 className="text-lg font-medium text-gray-900">시험지를 찾을 수 없습니다</h3>
        <p className="text-gray-500 mt-2 mb-6">삭제되었거나 존재하지 않는 시험지입니다.</p>
        <Link href="/exams">
          <Button variant="outline">
            <ArrowLeft className="h-4 w-4 mr-2" />
            저장된 시험지 목록
          </Button>
        </Link>
      </div>
    );
  }

  return (
    <div className="container mx-auto px-4 py-8 max-w-5xl">
      <div className="flex items-center justify-between mb-4 no-print">
        <Link href="/exams">
          <Button variant="ghost" className="text-gray-600">
            <ArrowLeft className="h-4 w-4 mr-2" />
            저장된 시험지 목록
          </Button>
        </Link>
        <div className="flex items-center gap-3">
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

      <ExamResult title={exam.title} examType={exam.examType} questions={exam.questions} />
    </div>
  );
}
