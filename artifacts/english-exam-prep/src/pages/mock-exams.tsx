import { useState } from "react";
import { Link } from "wouter";
import {
  useListMockExams,
  useDeleteMockExam,
  getListMockExamsQueryKey,
  useListSchoolProfiles,
  useCreateSchoolProfile,
  useUpdateSchoolProfile,
  useDeleteSchoolProfile,
  getListSchoolProfilesQueryKey
} from "@workspace/api-client-react";
import type { SchoolProfileInput, SchoolProfile } from "@workspace/api-client-react";
import { Card, CardContent, CardHeader, CardTitle, CardFooter, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { useQueryClient } from "@tanstack/react-query";
import { useToast } from "@/hooks/use-toast";
import { format } from "date-fns";
import {
  Building2,
  Trash2,
  Loader2,
  BookOpen,
  Calendar,
  ListChecks,
  Plus,
  Pencil,
  FileEdit,
  GraduationCap,
  Columns2
} from "lucide-react";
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
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

function SchoolProfileForm({ 
  profile, 
  onSave, 
  onCancel 
}: { 
  profile?: SchoolProfile; 
  onSave: (data: SchoolProfileInput) => void;
  onCancel: () => void;
}) {
  const [formData, setFormData] = useState<SchoolProfileInput>({
    region: profile?.region || "경기도 화성시",
    schoolName: profile?.schoolName || "",
    grade: profile?.grade || 2,
    semester: profile?.semester || 1,
    examType: profile?.examType || "1학기 중간고사",
    publisher: profile?.publisher || "YBM",
    defaultQuestionCount: profile?.defaultQuestionCount || 25,
    defaultExamMinutes: profile?.defaultExamMinutes || 45,
    defaultTotalScore: profile?.defaultTotalScore || 100,
    sourceRatio: profile?.sourceRatio || { textbook: 50, external: 50 },
    questionTypeRatio: profile?.questionTypeRatio || { objective: 70, shortAnswer: 10, essay: 15, writing: 5 },
    difficultyRatio: profile?.difficultyRatio || { basic: 10, midHigh: 35, high: 40, top: 15 },
    teacherNotes: profile?.teacherNotes || ""
  });

  const handleChange = (field: keyof SchoolProfileInput, value: any) => {
    setFormData(prev => ({ ...prev, [field]: value }));
  };

  return (
    <div className="space-y-4 py-4">
      <div className="grid grid-cols-2 gap-4">
        <div className="space-y-2">
          <Label>지역</Label>
          <Input value={formData.region} onChange={e => handleChange("region", e.target.value)} placeholder="예: 경기도 화성시" />
        </div>
        <div className="space-y-2">
          <Label>학교명</Label>
          <Input value={formData.schoolName} onChange={e => handleChange("schoolName", e.target.value)} placeholder="예: 안화중학교" />
        </div>
        <div className="space-y-2">
          <Label>학년</Label>
          <Input type="number" min={1} max={3} value={formData.grade} onChange={e => handleChange("grade", Number(e.target.value))} />
        </div>
        <div className="space-y-2">
          <Label>학기</Label>
          <Input type="number" min={1} max={2} value={formData.semester} onChange={e => handleChange("semester", Number(e.target.value))} />
        </div>
        <div className="space-y-2">
          <Label>시험 종류</Label>
          <Input value={formData.examType} onChange={e => handleChange("examType", e.target.value)} placeholder="예: 1학기 중간고사" />
        </div>
        <div className="space-y-2">
          <Label>기본 교과서 출판사</Label>
          <Input value={formData.publisher} onChange={e => handleChange("publisher", e.target.value)} placeholder="예: YBM" />
        </div>
      </div>
      <div className="flex justify-end gap-2 pt-4">
        <Button variant="outline" onClick={onCancel}>취소</Button>
        <Button onClick={() => onSave(formData)}>저장</Button>
      </div>
    </div>
  );
}

function SchoolProfilesManager() {
  const { data: profiles, isLoading } = useListSchoolProfiles();
  const createProfile = useCreateSchoolProfile();
  const updateProfile = useUpdateSchoolProfile();
  const deleteProfile = useDeleteSchoolProfile();
  const queryClient = useQueryClient();
  const { toast } = useToast();
  
  const [editingId, setEditingId] = useState<number | "new" | null>(null);

  const handleSave = (data: SchoolProfileInput) => {
    if (editingId === "new") {
      createProfile.mutate({ data }, {
        onSuccess: () => {
          queryClient.invalidateQueries({ queryKey: getListSchoolProfilesQueryKey() });
          setEditingId(null);
          toast({ title: "학교 프로필 추가됨" });
        }
      });
    } else if (editingId) {
      updateProfile.mutate({ id: editingId, data }, {
        onSuccess: () => {
          queryClient.invalidateQueries({ queryKey: getListSchoolProfilesQueryKey() });
          setEditingId(null);
          toast({ title: "학교 프로필 수정됨" });
        }
      });
    }
  };

  const handleDelete = (id: number) => {
    deleteProfile.mutate({ id }, {
      onSuccess: () => {
        queryClient.invalidateQueries({ queryKey: getListSchoolProfilesQueryKey() });
        toast({ title: "학교 프로필 삭제됨" });
      }
    });
  };

  if (isLoading) return <div className="p-4 text-center text-sm text-gray-500">로딩 중...</div>;

  return (
    <Dialog>
      <DialogTrigger asChild>
        <Button variant="outline">
          <Building2 className="mr-2 h-4 w-4" />
          학교 프로필 관리
        </Button>
      </DialogTrigger>
      <DialogContent className="max-w-3xl max-h-[80vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>학교 프로필 관리</DialogTitle>
          <DialogDescription>
            시험을 자주 출제하는 학교의 기본 설정(지역, 교과서, 출제 비율 등)을 미리 저장해두면 모의고사 생성 시 편리합니다.
          </DialogDescription>
        </DialogHeader>

        {editingId ? (
          <SchoolProfileForm 
            profile={profiles?.find(p => p.id === editingId)} 
            onSave={handleSave} 
            onCancel={() => setEditingId(null)} 
          />
        ) : (
          <div className="space-y-4">
            <div className="flex justify-end">
              <Button size="sm" onClick={() => setEditingId("new")}>
                <Plus className="h-4 w-4 mr-1" /> 새 프로필 추가
              </Button>
            </div>
            
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {profiles?.map(profile => (
                <Card key={profile.id} className="shadow-sm">
                  <CardHeader className="pb-2">
                    <CardTitle className="text-base flex items-center justify-between">
                      <span>{profile.schoolName} ({profile.grade}학년 {profile.semester}학기)</span>
                      <div className="flex gap-1">
                        <Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => setEditingId(profile.id)}>
                          <Pencil className="h-3.5 w-3.5" />
                        </Button>
                        <Button variant="ghost" size="icon" className="h-7 w-7 text-destructive hover:bg-destructive/10" onClick={() => handleDelete(profile.id)}>
                          <Trash2 className="h-3.5 w-3.5" />
                        </Button>
                      </div>
                    </CardTitle>
                    <CardDescription>{profile.region}</CardDescription>
                  </CardHeader>
                  <CardContent className="text-sm pb-4">
                    <div className="flex flex-col gap-1 text-gray-600">
                      <span>• {profile.examType}</span>
                      <span>• {profile.publisher} 교과서</span>
                      <span>• 문항 수: {profile.defaultQuestionCount}문항 / {profile.defaultTotalScore}점</span>
                    </div>
                  </CardContent>
                </Card>
              ))}
              {profiles?.length === 0 && (
                <div className="col-span-2 text-center py-8 text-sm text-gray-500 bg-gray-50 rounded-md border border-dashed">
                  저장된 학교 프로필이 없습니다.
                </div>
              )}
            </div>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}

export function MockExams() {
  const { data: exams, isLoading } = useListMockExams();
  const deleteExam = useDeleteMockExam();
  const queryClient = useQueryClient();
  const { toast } = useToast();

  const handleDelete = (id: number, e: React.MouseEvent) => {
    e.preventDefault();
    deleteExam.mutate(
      { id },
      {
        onSuccess: () => {
          toast({ title: "삭제 완료", description: "모의고사가 삭제되었습니다." });
          queryClient.invalidateQueries({ queryKey: getListMockExamsQueryKey() });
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
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center mb-8 gap-4">
        <div>
          <h1 className="text-3xl font-bold tracking-tight text-gray-900 flex items-center gap-2">
            <BookOpen className="h-8 w-8 text-primary" />
            학교별 모의고사
          </h1>
          <p className="text-gray-500 mt-2">출제 비율, 시험 범위, 배점을 세밀하게 조정하여 학교별 실전 모의고사를 제작하세요.</p>
        </div>
        <div className="flex flex-wrap gap-3">
          <SchoolProfilesManager />
          <Link href="/mock-exams/new?style=past_exam">
            <Button size="lg" variant="outline" className="font-semibold border-primary text-primary hover:bg-primary/5">
              <Columns2 className="h-5 w-5 mr-2" />
              기출문제 만들기
            </Button>
          </Link>
          <Link href="/mock-exams/new">
            <Button size="lg" className="font-semibold shadow-md">
              <Plus className="h-5 w-5 mr-2" />
              새 모의고사 만들기
            </Button>
          </Link>
        </div>
      </div>

      {exams && exams.length > 0 ? (
        <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
          {exams.map((exam) => (
            <Link key={exam.id} href={`/mock-exams/${exam.id}`}>
              <Card className="h-full hover:shadow-md transition-shadow cursor-pointer border-gray-200 group">
                <CardHeader className="pb-3">
                  <div className="flex items-center justify-between gap-2 mb-2">
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-semibold text-primary bg-primary/10 px-2 py-0.5 rounded flex items-center gap-1">
                        <GraduationCap className="h-3 w-3" />
                        {exam.schoolName}
                      </span>
                      {exam.status === "draft" && (
                        <span className="text-xs font-medium text-amber-600 bg-amber-100 px-2 py-0.5 rounded">
                          작성 중
                        </span>
                      )}
                    </div>
                  </div>
                  <CardTitle className="text-lg line-clamp-2 leading-tight group-hover:text-primary transition-colors">
                    {exam.title}
                  </CardTitle>
                </CardHeader>
                <CardContent className="pb-4">
                  <div className="flex flex-col gap-2 text-sm text-gray-500">
                    <div className="flex items-center gap-2">
                      <Calendar className="h-4 w-4 shrink-0" />
                      <span>{format(new Date(exam.createdAt), "yyyy년 MM월 dd일")} 생성</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <ListChecks className="h-4 w-4 shrink-0" />
                      <span>{exam.questionCount}문항 / {exam.totalScore}점 ({exam.examType})</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <FileEdit className="h-4 w-4 shrink-0" />
                      <span>승인 완료: {exam.approvedCount}/{exam.questionCount}</span>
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
                        <AlertDialogTitle>모의고사 삭제</AlertDialogTitle>
                        <AlertDialogDescription>
                          정말로 이 모의고사를 삭제하시겠습니까? 이 작업은 되돌릴 수 없습니다.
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
          <BookOpen className="h-12 w-12 mx-auto text-gray-300 mb-4" />
          <h3 className="text-lg font-medium text-gray-900">저장된 모의고사가 없습니다</h3>
          <p className="text-gray-500 mt-2 mb-6">첫 번째 학교별 실전 모의고사를 만들어보세요.</p>
          <Link href="/mock-exams/new">
            <Button>
              <Plus className="h-4 w-4 mr-2" />
              새 모의고사 만들기
            </Button>
          </Link>
        </div>
      )}
    </div>
  );
}
