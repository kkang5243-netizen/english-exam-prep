import {
  useListExams,
  useDeleteExam,
  getListExamsQueryKey,
} from "@workspace/api-client-react";
import { Card, CardContent, CardHeader, CardTitle, CardFooter } from "@/components/ui/card";
import { Link } from "wouter";
import { ClipboardList, Calendar, ListChecks, Trash2, Loader2, BookCheck } from "lucide-react";
import { format } from "date-fns";
import { Button } from "@/components/ui/button";
import { useQueryClient } from "@tanstack/react-query";
import { useToast } from "@/hooks/use-toast";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";

export function Exams() {
  const { data: exams, isLoading } = useListExams();
  const deleteExam = useDeleteExam();
  const queryClient = useQueryClient();
  const { toast } = useToast();

  const handleDelete = (id: number, e: React.MouseEvent) => {
    e.preventDefault();
    deleteExam.mutate(
      { id },
      {
        onSuccess: () => {
          toast({ title: "삭제 완료", description: "시험지가 삭제되었습니다." });
          queryClient.invalidateQueries({ queryKey: getListExamsQueryKey() });
        },
        onError: () => {
          toast({ title: "삭제 실패", description: "오류가 발생했습니다.", variant: "destructive" });
        },
      }
    );
  };

  if (isLoading) {
    return (
      <div className="flex h-[calc(100vh-4rem)] items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </div>
    );
  }

  return (
    <div className="container mx-auto px-4 py-8 max-w-6xl">
      <div className="mb-8">
        <h1 className="text-3xl font-bold tracking-tight text-gray-900">저장된 시험지</h1>
        <p className="text-gray-500 mt-2">저장된 모의고사를 다시 열어 인쇄하거나 정답으로 채점하세요.</p>
      </div>

      {exams && exams.length > 0 ? (
        <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
          {exams.map((exam) => (
            <Link key={exam.id} href={`/exams/${exam.id}`}>
              <Card className="h-full hover:shadow-md transition-shadow cursor-pointer border-gray-200 group">
                <CardHeader className="pb-3">
                  <div className="flex items-center justify-between gap-2 mb-1">
                    <span className="text-xs font-medium text-gray-400">#{exam.id}</span>
                    <span className="text-xs font-semibold text-primary bg-primary/10 px-2 py-0.5 rounded">
                      {exam.examType}
                    </span>
                  </div>
                  <CardTitle className="text-lg line-clamp-2 leading-tight group-hover:text-primary transition-colors">
                    {exam.title}
                  </CardTitle>
                </CardHeader>
                <CardContent className="pb-4">
                  <div className="flex flex-col gap-2 text-sm text-gray-500">
                    <div className="flex items-center gap-2">
                      <Calendar className="h-4 w-4 shrink-0" />
                      <span>{format(new Date(exam.createdAt), "yyyy년 MM월 dd일 HH:mm")}</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <ListChecks className="h-4 w-4 shrink-0" />
                      <span>{exam.questionCount}문항</span>
                    </div>
                  </div>
                </CardContent>
                <CardFooter className="pt-0 justify-end border-t mt-4 py-4">
                  <AlertDialog>
                    <AlertDialogTrigger asChild>
                      <Button
                        variant="ghost"
                        size="sm"
                        className="text-destructive hover:text-destructive hover:bg-destructive/10"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <Trash2 className="h-4 w-4 mr-2" />
                        삭제
                      </Button>
                    </AlertDialogTrigger>
                    <AlertDialogContent onClick={(e) => e.stopPropagation()}>
                      <AlertDialogHeader>
                        <AlertDialogTitle>시험지 삭제</AlertDialogTitle>
                        <AlertDialogDescription>
                          정말로 이 시험지를 삭제하시겠습니까? 이 작업은 되돌릴 수 없습니다.
                        </AlertDialogDescription>
                      </AlertDialogHeader>
                      <AlertDialogFooter>
                        <AlertDialogCancel>취소</AlertDialogCancel>
                        <AlertDialogAction
                          onClick={(e) => handleDelete(exam.id, e as unknown as React.MouseEvent)}
                          className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
                        >
                          삭제
                        </AlertDialogAction>
                      </AlertDialogFooter>
                    </AlertDialogContent>
                  </AlertDialog>
                </CardFooter>
              </Card>
            </Link>
          ))}
        </div>
      ) : (
        <div className="text-center py-24 bg-gray-50 rounded-lg border border-dashed border-gray-300">
          <ClipboardList className="h-12 w-12 mx-auto text-gray-300 mb-4" />
          <h3 className="text-lg font-medium text-gray-900">저장된 시험지가 없습니다</h3>
          <p className="text-gray-500 mt-2 mb-6">모의고사를 생성한 뒤 저장해보세요.</p>
          <Link href="/exam">
            <Button>
              <BookCheck className="h-4 w-4 mr-2" />
              모의고사 만들기
            </Button>
          </Link>
        </div>
      )}
    </div>
  );
}
