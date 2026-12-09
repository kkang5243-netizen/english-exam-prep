import { useState, useMemo } from "react";
import { useLocation } from "wouter";
import {
  useListSchoolProfiles,
  useListWorksheets,
  useGenerateMockExamCandidates,
  useSaveMockExam
} from "@workspace/api-client-react";
import type { 
  SchoolProfile, 
  MockExamConfig, 
  MockExamQuestion,
  GenerateMockExamInput
} from "@workspace/api-client-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Checkbox } from "@/components/ui/checkbox";
import { Textarea } from "@/components/ui/textarea";
import { Slider } from "@/components/ui/slider";
import { useToast } from "@/hooks/use-toast";
import { 
  Building2, Book, PieChart, Wand2, Loader2, ArrowRight, ArrowLeft, 
  CheckCircle2, Info, AlertTriangle, Columns2, FileText
} from "lucide-react";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import { liftEmbeddedChoices } from "@/lib/embedded-choices";

const STEPS = [
  { id: 1, title: "학교 정보", icon: Building2 },
  { id: 2, title: "시험 범위", icon: Book },
  { id: 3, title: "출제 비율", icon: PieChart },
  { id: 4, title: "문제 선택", icon: Wand2 }
];

const TOPICS = ["과학", "환경", "기술", "문화", "예술", "교육", "심리", "사회", "역사", "진로", "일상생활", "학교생활"];
const PUBLISHERS = ["YBM", "능률", "천재교육", "동아출판", "비상교육", "미래엔", "지학사", "직접 입력"];
const EXAM_TYPES = ["1학기 중간고사", "1학기 기말고사", "2학기 중간고사", "2학기 기말고사", "단원평가", "실전 대비 모의고사", "사용자 지정"];

function RatioInput({ 
  label, 
  value, 
  onChange, 
  error 
}: { 
  label: string, 
  value: number, 
  onChange: (val: number) => void,
  error?: boolean
}) {
  return (
    <div className="flex flex-col gap-2">
      <div className="flex justify-between items-center">
        <Label className={error ? "text-destructive" : ""}>{label}</Label>
        <span className={`font-medium ${error ? "text-destructive" : "text-primary"}`}>{value}%</span>
      </div>
      <Slider 
        value={[value]} 
        min={0} 
        max={100} 
        step={1} 
        onValueChange={vals => onChange(vals[0])}
        className={error ? "[&_[role=slider]]:border-destructive [&_[role=track]]:bg-destructive/20" : ""}
      />
    </div>
  );
}

export function MockExamNew() {
  const [, setLocation] = useLocation();
  const { toast } = useToast();
  
  const [step, setStep] = useState(1);
  const initialPastExam = new URLSearchParams(window.location.search).get("style") === "past_exam";
  const { data: profiles } = useListSchoolProfiles();
  const { data: worksheets } = useListWorksheets();
  const generateCandidates = useGenerateMockExamCandidates();
  const saveMockExam = useSaveMockExam();

  // Master Form State
  const [config, setConfig] = useState<MockExamConfig>({
    region: "", schoolName: "", grade: 2, semester: 1, examType: "1학기 중간고사",
    examDate: "", examMinutes: 45, totalQuestions: 25, totalScore: 100,
    publisher: "YBM", scopeText: "", worksheetIds: [], externalTopics: [],
    sourceRatio: { textbook: 50, external: 50 },
    questionTypeRatio: { objective: 70, shortAnswer: 10, essay: 15, writing: 5 },
    difficultyRatio: { basic: 10, midHigh: 35, high: 40, top: 15 },
    examStyle: initialPastExam ? "past_exam" : "standard",
    pastExamText: ""
  });
  const isPastExam = config.examStyle === "past_exam";
  const [examTitle, setExamTitle] = useState("");
  const [customPublisher, setCustomPublisher] = useState("");
  const [customExamType, setCustomExamType] = useState("");
  const [candidates, setCandidates] = useState<MockExamQuestion[]>([]);
  const [selectedIndices, setSelectedIndices] = useState<Set<number>>(new Set());

  // Ratios validation
  const sourceSum = config.sourceRatio.textbook + config.sourceRatio.external;
  const questionTypeSum = config.questionTypeRatio.objective + config.questionTypeRatio.shortAnswer + config.questionTypeRatio.essay + config.questionTypeRatio.writing;
  const difficultySum = config.difficultyRatio.basic + config.difficultyRatio.midHigh + config.difficultyRatio.high + config.difficultyRatio.top;
  const ratiosValid = sourceSum === 100 && questionTypeSum === 100 && difficultySum === 100;

  // Selected totals
  const selectedCount = selectedIndices.size;
  const selectedScore = Array.from(selectedIndices).reduce((acc, idx) => acc + (candidates[idx]?.points || 0), 0);

  const applyProfile = (pId: string) => {
    const p = profiles?.find(x => x.id.toString() === pId);
    if (!p) return;
    setConfig(prev => ({
      ...prev,
      region: p.region,
      schoolName: p.schoolName,
      grade: p.grade,
      semester: p.semester,
      examType: p.examType,
      publisher: p.publisher,
      totalQuestions: p.defaultQuestionCount,
      examMinutes: p.defaultExamMinutes,
      totalScore: p.defaultTotalScore,
      sourceRatio: p.sourceRatio,
      questionTypeRatio: p.questionTypeRatio,
      difficultyRatio: p.difficultyRatio
    }));
    setExamTitle(`${p.schoolName} ${p.grade}학년 ${p.semester}학기 ${p.examType}`);
  };

  const handleGenerate = () => {
    if (!examTitle.trim()) {
      toast({ title: "시험 제목을 입력하세요", variant: "destructive" });
      return;
    }
    
    // final adjustments before generation
    const finalConfig = { ...config };
    if (finalConfig.publisher === "직접 입력" && customPublisher) finalConfig.publisher = customPublisher;
    if (finalConfig.examType === "사용자 지정" && customExamType) finalConfig.examType = customExamType;

    // Move to the loading screen immediately so the click has visible feedback
    setStep(4);
    generateCandidates.mutate(
      { data: { title: examTitle, config: finalConfig } },
      {
        onSuccess: (data) => {
          setCandidates(data.candidates.map(liftEmbeddedChoices));
          setSelectedIndices(new Set());
        },
        onError: (error: unknown) => {
          const serverMessage =
            (error as { data?: { error?: string } })?.data?.error;
          setStep(3);
          toast({
            title: "문제 생성 실패",
            description: serverMessage ?? "AI 문제 생성 중 오류가 발생했습니다. 잠시 후 다시 시도해주세요.",
            variant: "destructive",
          });
        }
      }
    );
  };

  const handleSave = () => {
    if (selectedCount === 0) {
      toast({ title: "선택된 문제가 없습니다", variant: "destructive" });
      return;
    }
    const finalQuestions = Array.from(selectedIndices).sort((a, b) => a - b).map((idx, i) => ({
      ...candidates[idx],
      number: i + 1
    }));
    
    saveMockExam.mutate(
      { 
        data: {
          title: examTitle,
          status: "draft",
          config,
          questions: finalQuestions
        }
      },
      {
        onSuccess: (saved) => {
          toast({ title: "모의고사가 저장되었습니다." });
          setLocation(`/mock-exams/${saved.id}`);
        },
        onError: () => {
          toast({ title: "저장 실패", description: "모의고사 저장 중 오류가 발생했습니다.", variant: "destructive" });
        }
      }
    );
  };

  return (
    <div className="container mx-auto px-4 py-8 max-w-5xl">
      <div className="mb-8">
        <h1 className="text-3xl font-bold tracking-tight text-gray-900">{isPastExam ? "기출문제 만들기" : "새 모의고사 만들기"}</h1>
        <p className="text-gray-500 mt-2">
          {isPastExam
            ? "학교 기출 형식 그대로, 실제 학교 시험지와 같은 A4 2단 시험지로 만들어집니다."
            : "단계별로 설정을 입력하여 학교별 맞춤 시험지를 구성하세요."}
        </p>
      </div>

      <div className="flex justify-between items-center mb-8 relative">
        <div className="absolute top-1/2 left-0 w-full h-0.5 bg-gray-200 -z-10 -translate-y-1/2"></div>
        {STEPS.map((s, idx) => {
          const isActive = step === s.id;
          const isPast = step > s.id;
          return (
            <div key={s.id} className="flex flex-col items-center gap-2 bg-background px-4">
              <div className={`w-10 h-10 rounded-full flex items-center justify-center font-bold text-sm border-2 ${isActive ? 'border-primary bg-primary text-primary-foreground' : isPast ? 'border-primary bg-primary/10 text-primary' : 'border-gray-300 bg-white text-gray-400'}`}>
                {isPast ? <CheckCircle2 className="w-5 h-5" /> : <s.icon className="w-5 h-5" />}
              </div>
              <span className={`text-xs font-semibold ${isActive ? 'text-foreground' : 'text-gray-500'}`}>{s.title}</span>
            </div>
          );
        })}
      </div>

      <Card className="border-gray-200 shadow-sm mb-8">
        <CardContent className="p-6">
          {step === 1 && (
            <div className="space-y-6">
              <div className="space-y-3">
                <Label className="text-lg">출제 방식</Label>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3" role="radiogroup" aria-label="출제 방식">
                  {([
                    { value: "standard", icon: FileText, title: "일반 모의고사", desc: "문항별로 정리된 1단 시험지" },
                    { value: "past_exam", icon: Columns2, title: "기출문제 만들기", desc: "학교 기출 형식 · 학교 시험지와 같은 A4 2단 구성" },
                  ] as const).map(opt => {
                    const active = (config.examStyle ?? "standard") === opt.value;
                    return (
                      <button
                        key={opt.value}
                        type="button"
                        role="radio"
                        aria-checked={active}
                        onClick={() => setConfig(prev => ({ ...prev, examStyle: opt.value }))}
                        className={`flex items-start gap-3 rounded-lg border-2 p-4 text-left transition-colors ${active ? "border-primary bg-primary/5" : "border-gray-200 hover:border-gray-300 bg-white"}`}
                      >
                        <opt.icon className={`w-6 h-6 shrink-0 mt-0.5 ${active ? "text-primary" : "text-gray-400"}`} />
                        <span>
                          <span className="block font-semibold text-gray-900">{opt.title}</span>
                          <span className="block text-sm text-gray-500 mt-0.5">{opt.desc}</span>
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>

              <Separator />

              <div className="space-y-4">
                <Label className="text-lg">학교 프로필 불러오기</Label>
                <Select onValueChange={applyProfile}>
                  <SelectTrigger>
                    <SelectValue placeholder="저장된 학교 프로필 선택..." />
                  </SelectTrigger>
                  <SelectContent>
                    {profiles?.map(p => (
                      <SelectItem key={p.id} value={p.id.toString()}>
                        {p.schoolName} ({p.grade}학년 {p.semester}학기 {p.examType})
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <p className="text-sm text-gray-500">프로필을 선택하면 아래 정보가 자동 채워집니다. 개별 수정도 가능합니다.</p>
              </div>

              <Separator />

              <div className="space-y-4">
                <Label className="text-lg">기본 정보 입력</Label>
                <div className="space-y-2">
                  <Label>시험 제목</Label>
                  <Input value={examTitle} onChange={e => setExamTitle(e.target.value)} placeholder="예: 안화중학교 2학년 1학기 중간고사 대비" />
                </div>
                
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <Label>지역</Label>
                    <Input value={config.region} onChange={e => setConfig({...config, region: e.target.value})} placeholder="예: 경기도 화성시" />
                  </div>
                  <div className="space-y-2">
                    <Label>학교명</Label>
                    <Input value={config.schoolName} onChange={e => setConfig({...config, schoolName: e.target.value})} placeholder="예: 안화중학교" />
                  </div>
                  <div className="space-y-2">
                    <Label>학년</Label>
                    <Input type="number" min={1} max={3} value={config.grade} onChange={e => setConfig({...config, grade: Number(e.target.value)})} />
                  </div>
                  <div className="space-y-2">
                    <Label>학기</Label>
                    <Input type="number" min={1} max={2} value={config.semester} onChange={e => setConfig({...config, semester: Number(e.target.value)})} />
                  </div>
                  <div className="space-y-2">
                    <Label>시험 종류</Label>
                    <Select value={EXAM_TYPES.includes(config.examType) ? config.examType : "사용자 지정"} onValueChange={v => setConfig({...config, examType: v})}>
                      <SelectTrigger><SelectValue /></SelectTrigger>
                      <SelectContent>
                        {EXAM_TYPES.map(t => <SelectItem key={t} value={t}>{t}</SelectItem>)}
                      </SelectContent>
                    </Select>
                  </div>
                  {config.examType === "사용자 지정" && (
                    <div className="space-y-2">
                      <Label>사용자 지정 시험 종류</Label>
                      <Input value={customExamType} onChange={e => setCustomExamType(e.target.value)} placeholder="직접 입력" />
                    </div>
                  )}
                  <div className="space-y-2">
                    <Label>시험 예정일</Label>
                    <Input type="date" value={config.examDate || ""} onChange={e => setConfig({...config, examDate: e.target.value})} />
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  <div className="space-y-2">
                    <Label>시험 시간 (분)</Label>
                    <Input type="number" value={config.examMinutes} onChange={e => setConfig({...config, examMinutes: Number(e.target.value)})} />
                  </div>
                  <div className="space-y-2">
                    <Label>총 문항 수</Label>
                    <Input type="number" value={config.totalQuestions} onChange={e => setConfig({...config, totalQuestions: Number(e.target.value)})} />
                  </div>
                  <div className="space-y-2">
                    <Label>총점</Label>
                    <Input type="number" value={config.totalScore} onChange={e => setConfig({...config, totalScore: Number(e.target.value)})} />
                  </div>
                </div>
              </div>
            </div>
          )}

          {step === 2 && (
            <div className="space-y-8">
              <div className="p-4 bg-primary/5 border border-primary/20 rounded-md flex gap-3 text-sm text-primary-foreground/80 text-gray-700">
                <Info className="w-5 h-5 text-primary shrink-0" />
                <p>보유하거나 정당하게 이용할 수 있는 교과서 자료만 업로드/입력하세요. 자료는 이 계정 안에서만 사용됩니다.</p>
              </div>

              <div className="space-y-4">
                <Label className="text-lg">출판사 및 워크시트 선택</Label>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <Label>교과서 출판사</Label>
                    <Select value={PUBLISHERS.includes(config.publisher) ? config.publisher : "직접 입력"} onValueChange={v => setConfig({...config, publisher: v})}>
                      <SelectTrigger><SelectValue /></SelectTrigger>
                      <SelectContent>
                        {PUBLISHERS.map(t => <SelectItem key={t} value={t}>{t}</SelectItem>)}
                      </SelectContent>
                    </Select>
                  </div>
                  {config.publisher === "직접 입력" && (
                    <div className="space-y-2">
                      <Label>출판사 직접 입력</Label>
                      <Input value={customPublisher} onChange={e => setCustomPublisher(e.target.value)} placeholder="직접 입력" />
                    </div>
                  )}
                </div>

                <div className="space-y-2">
                  <Label>시험 범위로 사용할 워크시트 선택 (다중 선택 가능)</Label>
                  <ScrollArea className="h-48 border rounded-md p-2">
                    {worksheets?.length ? worksheets.map(ws => (
                      <div key={ws.id} className="flex items-center space-x-2 py-2">
                        <Checkbox 
                          id={`ws-${ws.id}`} 
                          checked={config.worksheetIds.includes(ws.id)}
                          onCheckedChange={(c) => {
                            setConfig(prev => ({
                              ...prev,
                              worksheetIds: c 
                                ? [...prev.worksheetIds, ws.id]
                                : prev.worksheetIds.filter(id => id !== ws.id)
                            }));
                          }}
                        />
                        <Label htmlFor={`ws-${ws.id}`} className="font-normal cursor-pointer leading-tight flex-1">
                          {ws.title} <span className="text-gray-400 text-xs ml-2">({ws.questionCount}문항)</span>
                        </Label>
                      </div>
                    )) : (
                      <p className="text-sm text-gray-500 p-2">저장된 워크시트가 없습니다.</p>
                    )}
                  </ScrollArea>
                </div>
              </div>

              {isPastExam && (
                <>
                  <Separator />
                  <div className="space-y-2">
                    <Label className="text-lg">학교 기출 시험지 (선택)</Label>
                    <p className="text-sm text-gray-500">
                      이 학교의 지난 시험지 내용을 붙여넣으면 문항 순서·발문 말투·유형 비중·서술형 조건 형식을 그대로 따라 새 문제를 만듭니다.
                      비워두면 일반적인 중학교 정기고사 형식으로 출제합니다.
                    </p>
                    <Textarea
                      className="min-h-[180px]"
                      placeholder={"예)\n1. 다음 대화의 빈칸에 들어갈 말로 가장 알맞은 것은? [3점]\nA: ...\n① ... ② ... ③ ... ④ ... ⑤ ...\n\n[서술형 1] 다음 <조건>에 맞게 ..."}
                      value={config.pastExamText || ""}
                      onChange={e => setConfig({ ...config, pastExamText: e.target.value })}
                    />
                  </div>
                </>
              )}

              <Separator />

              <div className="space-y-4">
                <Label className="text-lg">추가 지문 및 외부 주제</Label>
                <div className="space-y-2">
                  <Label>추가 범위 자료 (본문/대화문 텍스트 직접 입력)</Label>
                  <Textarea 
                    className="min-h-[120px]" 
                    placeholder="교과서 본문, 학교 프린트 등 추가로 출제할 텍스트를 붙여넣으세요..."
                    value={config.scopeText || ""}
                    onChange={e => setConfig({...config, scopeText: e.target.value})}
                  />
                </div>

                <div className="space-y-2">
                  <Label>외부 지문 출제 주제 (다중 선택)</Label>
                  <div className="flex flex-wrap gap-2 mt-2">
                    {TOPICS.map(topic => {
                      const isSelected = config.externalTopics.includes(topic);
                      return (
                        <Badge 
                          key={topic} 
                          variant={isSelected ? "default" : "outline"}
                          className="cursor-pointer text-sm py-1"
                          onClick={() => {
                            setConfig(prev => ({
                              ...prev,
                              externalTopics: isSelected 
                                ? prev.externalTopics.filter(t => t !== topic)
                                : [...prev.externalTopics, topic]
                            }));
                          }}
                        >
                          {topic}
                        </Badge>
                      );
                    })}
                  </div>
                </div>
              </div>
            </div>
          )}

          {step === 3 && (
            <div className="space-y-8">
              <div className="space-y-4">
                <div className="flex items-center justify-between">
                  <Label className="text-lg">출처 비율 (합계 100%)</Label>
                  <span className={`text-sm font-bold ${sourceSum !== 100 ? "text-destructive" : "text-green-600"}`}>
                    현재 합계: {sourceSum}%
                  </span>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-8 p-6 bg-gray-50 rounded-lg border">
                  <RatioInput 
                    label="교과서 기반" 
                    value={config.sourceRatio.textbook} 
                    onChange={v => setConfig(p => ({ ...p, sourceRatio: { textbook: v, external: 100 - v } }))} 
                  />
                  <RatioInput 
                    label="외부 지문" 
                    value={config.sourceRatio.external} 
                    onChange={v => setConfig(p => ({ ...p, sourceRatio: { textbook: 100 - v, external: v } }))} 
                  />
                </div>
              </div>

              <div className="space-y-4">
                <div className="flex items-center justify-between">
                  <Label className="text-lg">문항 유형 비율 (합계 100%)</Label>
                  <span className={`text-sm font-bold ${questionTypeSum !== 100 ? "text-destructive" : "text-green-600"}`}>
                    현재 합계: {questionTypeSum}%
                  </span>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 p-6 bg-gray-50 rounded-lg border">
                  <RatioInput label="객관식" value={config.questionTypeRatio.objective} error={questionTypeSum !== 100} onChange={v => setConfig(p => ({ ...p, questionTypeRatio: { ...p.questionTypeRatio, objective: v } }))} />
                  <RatioInput label="단답형" value={config.questionTypeRatio.shortAnswer} error={questionTypeSum !== 100} onChange={v => setConfig(p => ({ ...p, questionTypeRatio: { ...p.questionTypeRatio, shortAnswer: v } }))} />
                  <RatioInput label="서술형" value={config.questionTypeRatio.essay} error={questionTypeSum !== 100} onChange={v => setConfig(p => ({ ...p, questionTypeRatio: { ...p.questionTypeRatio, essay: v } }))} />
                  <RatioInput label="영작형" value={config.questionTypeRatio.writing} error={questionTypeSum !== 100} onChange={v => setConfig(p => ({ ...p, questionTypeRatio: { ...p.questionTypeRatio, writing: v } }))} />
                </div>
              </div>

              <div className="space-y-4">
                <div className="flex items-center justify-between">
                  <Label className="text-lg">난이도 비율 (합계 100%)</Label>
                  <span className={`text-sm font-bold ${difficultySum !== 100 ? "text-destructive" : "text-green-600"}`}>
                    현재 합계: {difficultySum}%
                  </span>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 p-6 bg-gray-50 rounded-lg border">
                  <RatioInput label="기본" value={config.difficultyRatio.basic} error={difficultySum !== 100} onChange={v => setConfig(p => ({ ...p, difficultyRatio: { ...p.difficultyRatio, basic: v } }))} />
                  <RatioInput label="중상" value={config.difficultyRatio.midHigh} error={difficultySum !== 100} onChange={v => setConfig(p => ({ ...p, difficultyRatio: { ...p.difficultyRatio, midHigh: v } }))} />
                  <RatioInput label="고난도" value={config.difficultyRatio.high} error={difficultySum !== 100} onChange={v => setConfig(p => ({ ...p, difficultyRatio: { ...p.difficultyRatio, high: v } }))} />
                  <RatioInput label="최상위" value={config.difficultyRatio.top} error={difficultySum !== 100} onChange={v => setConfig(p => ({ ...p, difficultyRatio: { ...p.difficultyRatio, top: v } }))} />
                </div>
              </div>
            </div>
          )}

          {step === 4 && (
            <div className="space-y-6">
              {generateCandidates.isPending ? (
                <div className="py-24 flex flex-col items-center justify-center text-center">
                  <div className="relative mb-6">
                    <Loader2 className="w-16 h-16 animate-spin text-primary opacity-20" />
                    <Wand2 className="w-6 h-6 text-primary absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2" />
                  </div>
                  <h3 className="text-xl font-bold text-gray-900 mb-2">모의고사 문항을 생성하고 있습니다</h3>
                  <p className="text-gray-500 max-w-md mx-auto">
                    선택한 출제 비율과 시험 범위를 바탕으로 약 1~3분 정도 소요될 수 있습니다. 창을 닫지 말고 기다려주세요.
                  </p>
                </div>
              ) : (
                <>
                  <div className="sticky top-16 bg-white/95 backdrop-blur z-10 py-4 border-b flex items-center justify-between shadow-sm -mx-6 px-6 mb-6">
                    <div>
                      <h2 className="font-bold text-lg">최종 문항 선택</h2>
                      <p className="text-sm text-gray-500">생성된 후보 문항 중 출제할 문항을 선택하세요.</p>
                    </div>
                    <div className="flex items-center gap-4">
                      <div className="text-right">
                        <div className="text-sm font-medium">
                          선택 문항: <span className={selectedCount > config.totalQuestions ? "text-destructive font-bold" : "text-primary font-bold"}>{selectedCount}</span> / {config.totalQuestions}
                        </div>
                        <div className="text-sm text-gray-500">
                          예상 총점: <span className={selectedScore !== config.totalScore ? "text-amber-600 font-bold" : "text-primary font-bold"}>{selectedScore}</span> / {config.totalScore}
                        </div>
                      </div>
                      <Button onClick={handleSave} disabled={selectedCount === 0 || saveMockExam.isPending}>
                        {saveMockExam.isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                        선택 완료 및 편집기 이동
                      </Button>
                    </div>
                  </div>

                  <div className="space-y-6">
                    {candidates.map((q, idx) => {
                      const isSelected = selectedIndices.has(idx);
                      const hasWarning = q.validation.ambiguityDetected || !q.validation.singleCorrectAnswer || !q.validation.evidenceExists;
                      
                      return (
                        <div 
                          key={idx} 
                          className={`relative p-5 rounded-lg border-2 transition-all ${isSelected ? 'border-primary bg-primary/5' : 'border-gray-200 bg-white hover:border-gray-300'}`}
                        >
                          <div className="absolute top-4 right-4">
                            <Checkbox 
                              className="w-6 h-6 data-[state=checked]:bg-primary data-[state=checked]:text-primary-foreground"
                              checked={isSelected}
                              onCheckedChange={(c) => {
                                setSelectedIndices(prev => {
                                  const next = new Set(prev);
                                  if (c) next.add(idx); else next.delete(idx);
                                  return next;
                                });
                              }}
                            />
                          </div>

                          <div className="flex flex-wrap gap-2 mb-3 pr-10">
                            <Badge variant={q.sourceType === "textbook" ? "default" : "secondary"}>
                              {q.sourceType === "textbook" ? "교과서 연계" : "외부 지문"}
                            </Badge>
                            <Badge variant="outline">{q.category}</Badge>
                            <Badge variant="outline" className="bg-blue-50 text-blue-700 border-blue-200">
                              {q.format === "multiple_choice" ? "객관식" : q.format === "short_answer" ? "단답형" : q.format === "essay" ? "서술형" : "영작형"}
                            </Badge>
                            <Badge variant="outline" className="bg-amber-50 text-amber-700 border-amber-200">
                              {q.difficulty === "basic" ? "기본" : q.difficulty === "mid_high" ? "중상" : q.difficulty === "high" ? "고난도" : "최상위"}
                            </Badge>
                            <span className="text-sm font-semibold ml-2 text-gray-700">{q.points}점</span>
                          </div>

                          {hasWarning && (
                            <div className="mb-4 p-3 bg-amber-50 border border-amber-200 rounded-md flex gap-2 text-amber-800 text-sm">
                              <AlertTriangle className="w-5 h-5 shrink-0" />
                              <div>
                                <strong className="block mb-1">AI 검증 경고</strong>
                                <p>{q.validation.reviewMessage}</p>
                              </div>
                            </div>
                          )}

                          <div className="space-y-4">
                            {q.passage && (
                              <div className="p-4 bg-gray-50 border rounded-md whitespace-pre-wrap font-serif leading-relaxed text-sm">
                                {q.passage}
                              </div>
                            )}
                            
                            <div className="font-semibold text-lg flex gap-2">
                              <span>Q.</span>
                              <p className="whitespace-pre-wrap">{q.question}</p>
                            </div>

                            {q.choices && q.choices.length > 0 && (
                              <div className="pl-6 space-y-2">
                                {q.choices.map((choice, i) => (
                                  <div key={i} className={`text-sm ${q.answer === (i+1).toString() ? "font-bold text-primary" : "text-gray-700"}`}>
                                    {["①", "②", "③", "④", "⑤"][i] || `(${i+1})`} {choice}
                                  </div>
                                ))}
                              </div>
                            )}

                            <div className="mt-4 pt-4 border-t border-dashed space-y-2 text-sm">
                              <div className="flex gap-2">
                                <span className="font-bold text-gray-700 shrink-0">정답:</span>
                                <span className="text-red-600 font-bold">{q.answer}</span>
                              </div>
                              <div className="flex gap-2">
                                <span className="font-bold text-gray-700 shrink-0">해설:</span>
                                <span className="text-gray-600">{q.explanation}</span>
                              </div>
                              {q.evidence && (
                                <div className="flex gap-2">
                                  <span className="font-bold text-gray-700 shrink-0">근거:</span>
                                  <span className="text-gray-500 italic">{q.evidence}</span>
                                </div>
                              )}
                              {q.sourceReference && q.sourceType === "textbook" && (
                                <div className="flex gap-2 text-xs text-gray-500 mt-2 bg-gray-50 p-2 rounded">
                                  <span className="font-semibold">연계 정보:</span>
                                  {q.sourceReference.lesson} | 문법: {q.sourceReference.grammarPoints.join(", ")} | 어휘: {q.sourceReference.vocabularyPoints.join(", ")}
                                </div>
                              )}
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </>
              )}
            </div>
          )}
        </CardContent>
      </Card>

      <div className="flex justify-between items-center no-print">
        <Button 
          variant="outline" 
          onClick={() => setStep(s => Math.max(1, s - 1))}
          disabled={step === 1 || (step === 4 && generateCandidates.isPending)}
        >
          <ArrowLeft className="w-4 h-4 mr-2" />
          이전 단계
        </Button>

        {step < 4 ? (
          <Button 
            onClick={() => {
              if (step === 3) {
                if (!ratiosValid) {
                  toast({ title: "비율 설정 오류", description: "모든 비율의 합계가 100%가 되어야 합니다.", variant: "destructive" });
                  return;
                }
                handleGenerate();
              } else {
                if (step === 1 && (!examTitle.trim() || !config.schoolName)) {
                  toast({ title: "필수 정보 누락", description: "시험 제목과 학교명을 입력하세요.", variant: "destructive" });
                  return;
                }
                setStep(s => Math.min(4, s + 1));
              }
            }}
            className="min-w-[120px]"
            disabled={step === 3 && generateCandidates.isPending}
          >
            {step === 3 && generateCandidates.isPending && (
              <Loader2 className="w-4 h-4 mr-2 animate-spin" />
            )}
            {step === 3
              ? generateCandidates.isPending
                ? "생성 중..."
                : "문제 생성하기"
              : "다음 단계"}
            {step !== 3 && <ArrowRight className="w-4 h-4 ml-2" />}
          </Button>
        ) : null}
      </div>
    </div>
  );
}
