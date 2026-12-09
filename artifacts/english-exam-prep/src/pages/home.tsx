import { useRef, useState, type DragEvent } from "react";
import { useLocation } from "wouter";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { extractPassageFromFile, useGenerateWorksheet, useGenerateEssayWorkbook, useGenerateVocabGrammar, useGenerateWordRelations, useSaveWorksheet, getGetWorksheetQueryKey, getListWorksheetsQueryKey, getGetWorksheetStatsQueryKey } from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { useToast } from "@/hooks/use-toast";
import { WorksheetResult } from "@/components/worksheet-result";
import { Sparkles, Save, Loader2, UploadCloud, FileText, X, CheckCircle2 } from "lucide-react";
import { GeneratedContent } from "@workspace/api-client-react";
import { Label } from "@/components/ui/label";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { OptionalClassification } from "@/components/folders/optional-classification";
import { FolderPicker } from "@/components/folders/folder-picker";
import { getListWorksheetFoldersQueryKey } from "@workspace/api-client-react";
import { EMPTY_FORM, fromForm, validateForm, type ClassificationForm } from "@/lib/classification";

const formSchema = z.object({
  title: z.string().min(1, "제목을 입력해주세요."),
  passage: z.string().min(20, "지문을 20자 이상 입력해주세요."),
});

export function Home() {
  const { toast } = useToast();
  const [, setLocation] = useLocation();
  const generateWorksheet = useGenerateWorksheet();
  const saveWorksheet = useSaveWorksheet();
  const generateEssay = useGenerateEssayWorkbook();
  const generateVocabGrammar = useGenerateVocabGrammar();
  const generateWordRelations = useGenerateWordRelations();
  const previewTokenRef = useRef(0);
  const [essayPendingToken, setEssayPendingToken] = useState<number | null>(null);
  const [vgPendingToken, setVgPendingToken] = useState<number | null>(null);
  const queryClient = useQueryClient();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [isExtracting, setIsExtracting] = useState(false);
  const [uploadedFileName, setUploadedFileName] = useState<string | null>(null);
  const [generatedData, setGeneratedData] = useState<{
    title: string;
    passage: string;
    content: GeneratedContent;
  } | null>(null);
  const [saveOpen, setSaveOpen] = useState(false);
  const [saveTitle, setSaveTitle] = useState("");
  const [saveCls, setSaveCls] = useState<ClassificationForm>({ ...EMPTY_FORM });
  const [saveFolder, setSaveFolder] = useState<number | null>(null);
  const [saveError, setSaveError] = useState<string | null>(null);

  const form = useForm<z.infer<typeof formSchema>>({
    resolver: zodResolver(formSchema),
    defaultValues: {
      title: "",
      passage: "",
    },
  });

  async function handleUpload(file: File) {
    const allowedTypes = ["image/png", "image/jpeg", "image/webp", "application/pdf"];
    if (!allowedTypes.includes(file.type)) {
      toast({
        title: "지원하지 않는 파일입니다",
        description: "PNG, JPG, WebP 또는 PDF 파일을 선택해주세요.",
        variant: "destructive",
      });
      return;
    }
    if (file.size > 12 * 1024 * 1024) {
      toast({
        title: "파일이 너무 큽니다",
        description: "최대 12MB까지 업로드할 수 있습니다.",
        variant: "destructive",
      });
      return;
    }

    setIsExtracting(true);
    setUploadedFileName(file.name);
    try {
      const data = await extractPassageFromFile({
        file,
        fileName: file.name,
        fileType: file.type as "image/png" | "image/jpeg" | "image/webp" | "application/pdf",
      });

      form.setValue("passage", data.passage, { shouldDirty: true, shouldTouch: true, shouldValidate: true });
      if (!form.getValues("title").trim()) {
        form.setValue("title", file.name.replace(/\.[^.]+$/, ""), { shouldDirty: true, shouldValidate: true });
      }
      toast({
        title: "영어 지문 인식 완료",
        description: "추출된 내용을 확인하고 필요하면 수정해주세요.",
      });
    } catch (error) {
      setUploadedFileName(null);
      toast({
        title: "파일 인식 실패",
        description: error instanceof Error ? error.message : "더 선명한 파일로 다시 시도해주세요.",
        variant: "destructive",
      });
    } finally {
      setIsExtracting(false);
      if (fileInputRef.current) fileInputRef.current.value = "";
    }
  }

  function handleDrop(event: DragEvent<HTMLDivElement>) {
    event.preventDefault();
    setIsDragging(false);
    const file = event.dataTransfer.files[0];
    if (file) void handleUpload(file);
  }

  function clearUpload() {
    setUploadedFileName(null);
    form.setValue("passage", "", { shouldDirty: true, shouldValidate: true });
  }

  function onSubmit(values: z.infer<typeof formSchema>) {
    generateWorksheet.mutate(
      { data: values },
      {
        onSuccess: (data) => {
          previewTokenRef.current += 1;
          setEssayPendingToken(null);
          setVgPendingToken(null);
          setSaveTitle(values.title);
          setSaveCls({ ...EMPTY_FORM });
          setSaveError(null);
          setGeneratedData({
            title: values.title,
            passage: values.passage,
            content: data,
          });
          toast({
            title: "워크시트 생성 완료",
            description: "이어서 영영 단어장과 지문 문법 20문제를 만들고 있어요. 1~2분 정도 걸립니다.",
          });
          addPreviewVocabGrammar({ title: values.title, passage: values.passage, content: data }, previewTokenRef.current);
        },
        onError: () => {
          toast({
            title: "오류 발생",
            description: "워크시트를 생성하는 중 오류가 발생했습니다.",
            variant: "destructive",
          });
        },
      }
    );
  }

  function addPreviewVocabGrammar(
    target: { title: string; passage: string; content: GeneratedContent } | null = generatedData,
    token: number = previewTokenRef.current,
  ) {
    if (!target || target.content.vocabGrammar) return;
    const { title, passage } = target;
    setVgPendingToken(token);
    generateVocabGrammar.mutate({ data: { title, passage, words: target.content.vocabulary } }, {
      onSuccess: (result) => {
        if (previewTokenRef.current !== token) return;
        setGeneratedData((prev) =>
          prev && prev.title === title && prev.passage === passage
            ? { ...prev, content: { ...prev.content, vocabGrammar: result } }
            : prev);
        toast({ title: "영영 단어장·문법 20문제 완성", description: "2번 단어장, 2-2번 단어 시험지, 18번 문법 20문제에서 확인하세요. 저장하면 함께 보관됩니다." });
      },
      onError: (error) => {
        if (previewTokenRef.current !== token) return;
        const message = typeof error === "object" && error !== null && "data" in error
          ? (error as { data?: { error?: string } }).data?.error : undefined;
        toast({ title: "영영 단어장·문법 문제 생성 실패", description: (message || "잠시 후 다시 시도해주세요.") + " 2번 단어장 탭에서 다시 만들 수 있어요.", variant: "destructive" });
      },
      onSettled: () => {
        setVgPendingToken((cur) => (cur === token ? null : cur));
      },
    });
  }

  // New sets already come with 유의어·반의어; this fills in a preview made before that.
  function addPreviewWordRelations() {
    const vg = generatedData?.content.vocabGrammar;
    if (!generatedData || !vg || generateWordRelations.isPending) return;
    const token = previewTokenRef.current;
    const { title, passage } = generatedData;
    generateWordRelations.mutate({ data: { words: vg.words } }, {
      onSuccess: (result) => {
        if (previewTokenRef.current !== token) return;
        setGeneratedData((prev) =>
          prev && prev.title === title && prev.passage === passage && prev.content.vocabGrammar
            ? { ...prev, content: { ...prev.content, vocabGrammar: { ...prev.content.vocabGrammar, words: result.words } } }
            : prev);
        toast({ title: "유의어·반의어 추가 완료", description: "2번 단어장과 2-2번 단어 시험지에서 확인하세요." });
      },
      onError: (error) => {
        if (previewTokenRef.current !== token) return;
        const message = typeof error === "object" && error !== null && "data" in error
          ? (error as { data?: { error?: string } }).data?.error : undefined;
        toast({ title: "유의어·반의어 생성 실패", description: message || "잠시 후 다시 시도해주세요.", variant: "destructive" });
      },
    });
  }

  function addPreviewEssay() {
    if (!generatedData || generatedData.content.essayWorkbook || essayPendingToken !== null) return;
    const token = previewTokenRef.current;
    const { title, passage } = generatedData;
    setEssayPendingToken(token);
    generateEssay.mutate({ data: { title, passage } }, {
      onSuccess: (essay) => {
        if (previewTokenRef.current !== token) return;
        setGeneratedData((prev) =>
          prev && prev.title === title && prev.passage === passage
            ? { ...prev, content: { ...prev.content, essayWorkbook: essay } }
            : prev);
        toast({ title: "에세이 모범답안 생성 완료", description: "저장하면 라이브러리에도 함께 보관됩니다." });
      },
      onError: (error) => {
        if (previewTokenRef.current !== token) return;
        const message = typeof error === "object" && error !== null && "data" in error
          ? (error as { data?: { error?: string } }).data?.error : undefined;
        toast({ title: "모범답안 생성 실패", description: message || "잠시 후 다시 시도해주세요.", variant: "destructive" });
      },
      onSettled: () => {
        setEssayPendingToken((cur) => (cur === token ? null : cur));
      },
    });
  }

  function openSaveDialog() {
    if (!generatedData || saveWorksheet.isPending) return;
    setSaveTitle((t) => t || generatedData.title);
    setSaveError(null);
    setSaveOpen(true);
  }

  function handleSave() {
    if (!generatedData || saveWorksheet.isPending) return;
    const title = saveTitle.trim();
    if (!title || title.length > 200) { setSaveError("워크시트 이름을 1~200자로 입력해주세요."); return; }
    const invalid = validateForm(saveCls);
    if (invalid) { setSaveError(invalid); return; }
    setSaveError(null);

    saveWorksheet.mutate(
      {
        data: {
          title,
          classification: fromForm(saveCls),
          folderId: saveFolder,
          passage: generatedData.passage,
          chunking: generatedData.content.chunking,
          grammar: generatedData.content.grammar,
          vocabulary: generatedData.content.vocabulary,
          syntax: generatedData.content.syntax,
          readingWorkbook: generatedData.content.readingWorkbook,
          essayWorkbook: generatedData.content.essayWorkbook ?? null,
          vocabGrammar: generatedData.content.vocabGrammar ?? null,
          questions: generatedData.content.questions,
        },
      },
      {
        onSuccess: (data) => {
          queryClient.setQueryData(getGetWorksheetQueryKey(data.id), data);
          void queryClient.invalidateQueries({ queryKey: getListWorksheetsQueryKey() });
          void queryClient.invalidateQueries({ queryKey: getGetWorksheetStatsQueryKey() });
          void queryClient.invalidateQueries({ queryKey: getListWorksheetFoldersQueryKey() });
          setSaveOpen(false);
          toast({
            title: "저장 완료",
            description: "워크시트가 라이브러리에 저장되었습니다.",
          });
          setLocation(`/worksheets/${data.id}`);
        },
        onError: (error) => {
          const message = typeof error === "object" && error !== null && "data" in error
            ? (error as { data?: { error?: string } }).data?.error : undefined;
          setSaveError(message || "저장하지 못했습니다. 입력한 정보와 생성 결과는 그대로 유지됩니다.");
          toast({
            title: "저장 실패",
            description: message || "저장하지 못했습니다. 생성 결과는 그대로 유지됩니다. 다시 저장해주세요.",
            variant: "destructive",
          });
        },
      }
    );
  }

  return (
    <div className="container mx-auto px-4 py-8 max-w-5xl">
      <div className="mb-8">
        <h1 className="text-3xl font-bold tracking-tight text-gray-900">새 워크시트 생성</h1>
        <p className="text-gray-500 mt-2">영어 지문을 입력하면 끊어읽기·단어장·문법 요약·구문독해, 한국어 뜻을 보고 영어로 쓰는 단어 시험, 영어 독해 퀴즈 10문항, 실전 대비 25문항, 영영·영한·한영 단어장과 단어 시험 3종, 지문 문법 20문제가 자동으로 생성됩니다. 교재 한 권은 「교재 PDF 통째로」 메뉴에서 유닛별로 한 번에 만들 수 있어요.</p>
      </div>

      <div className="grid gap-8 grid-cols-1 lg:grid-cols-12">
        <div className={`${generatedData ? 'lg:col-span-4' : 'lg:col-span-12'} transition-all duration-300`}>
          <Card className="shadow-sm">
            <CardHeader>
              <CardTitle>지문 입력</CardTitle>
              <CardDescription>직접 붙여넣거나 교재 이미지·PDF에서 영어 지문을 자동으로 가져오세요.</CardDescription>
            </CardHeader>
            <CardContent>
              <Form {...form}>
                <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-6">
                  <FormField
                    control={form.control}
                    name="title"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>워크시트 제목</FormLabel>
                        <FormControl>
                          <Input placeholder="예: 중2 천재(이) 3과 본문" {...field} />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                  <div className="space-y-2">
                    <div className="text-sm font-medium text-gray-900">이미지·PDF 자동 인식</div>
                    <input
                      ref={fileInputRef}
                      type="file"
                      accept=".png,.jpg,.jpeg,.webp,.pdf,image/png,image/jpeg,image/webp,application/pdf"
                      className="hidden"
                      onChange={(event) => {
                        const file = event.target.files?.[0];
                        if (file) void handleUpload(file);
                      }}
                    />
                    <div
                      role="button"
                      tabIndex={0}
                      onClick={() => !isExtracting && fileInputRef.current?.click()}
                      onKeyDown={(event) => {
                        if ((event.key === "Enter" || event.key === " ") && !isExtracting) {
                          event.preventDefault();
                          fileInputRef.current?.click();
                        }
                      }}
                      onDragOver={(event) => {
                        event.preventDefault();
                        setIsDragging(true);
                      }}
                      onDragLeave={() => setIsDragging(false)}
                      onDrop={handleDrop}
                      className={`rounded-lg border-2 border-dashed px-5 py-6 text-center transition-colors ${
                        isDragging
                          ? "border-primary bg-primary/5"
                          : uploadedFileName
                            ? "border-green-300 bg-green-50"
                            : "border-gray-300 bg-gray-50 hover:border-primary/60 hover:bg-primary/5"
                      } ${isExtracting ? "cursor-wait" : "cursor-pointer"}`}
                    >
                      {isExtracting ? (
                        <>
                          <Loader2 className="mx-auto h-8 w-8 animate-spin text-primary" />
                          <p className="mt-3 text-sm font-semibold text-gray-800">파일에서 영어 지문을 읽고 있습니다...</p>
                          <p className="mt-1 truncate text-xs text-gray-500">{uploadedFileName}</p>
                        </>
                      ) : uploadedFileName ? (
                        <div className="flex items-center justify-center gap-3">
                          <CheckCircle2 className="h-7 w-7 shrink-0 text-green-600" />
                          <div className="min-w-0 text-left">
                            <p className="truncate text-sm font-semibold text-green-800">{uploadedFileName}</p>
                            <p className="text-xs text-green-700">지문 인식 완료 · 다른 파일을 선택하려면 클릭</p>
                          </div>
                          <button
                            type="button"
                            aria-label="업로드한 파일 제거"
                            className="ml-2 rounded-full p-1 text-gray-500 hover:bg-white hover:text-gray-900"
                            onClick={(event) => {
                              event.stopPropagation();
                              clearUpload();
                            }}
                          >
                            <X className="h-4 w-4" />
                          </button>
                        </div>
                      ) : (
                        <>
                          <UploadCloud className="mx-auto h-9 w-9 text-primary" />
                          <p className="mt-3 text-sm font-semibold text-gray-800">이미지 또는 PDF를 올려주세요</p>
                          <p className="mt-1 text-xs text-gray-500">클릭해서 선택하거나 여기에 끌어놓기</p>
                          <div className="mt-3 flex items-center justify-center gap-2 text-[11px] text-gray-500">
                            <FileText className="h-3.5 w-3.5" />
                            PNG · JPG · WebP · PDF / 최대 12MB
                          </div>
                        </>
                      )}
                    </div>
                  </div>
                  <FormField
                    control={form.control}
                    name="passage"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>영어 지문</FormLabel>
                        <FormControl>
                          <Textarea
                            placeholder="이곳에 영어 지문을 입력하세요..."
                            className="min-h-[300px] resize-y font-mono text-sm leading-relaxed"
                            {...field}
                          />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                  <Button
                    type="submit"
                    className="w-full"
                    disabled={generateWorksheet.isPending || isExtracting}
                  >
                    {generateWorksheet.isPending ? (
                      <>
                        <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                        워크시트 생성 중...
                      </>
                    ) : (
                      <>
                        <Sparkles className="mr-2 h-4 w-4" />
                        워크시트 생성
                      </>
                    )}
                  </Button>
                </form>
              </Form>
            </CardContent>
          </Card>
        </div>

        {generatedData && (
          <div className="lg:col-span-8 animate-in fade-in slide-in-from-bottom-4 duration-500">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-xl font-bold text-gray-900">생성 결과 미리보기</h2>
              <Button onClick={openSaveDialog} data-testid="button-open-save" disabled={saveWorksheet.isPending || essayPendingToken !== null || vgPendingToken !== null} variant="default">
                {saveWorksheet.isPending ? (
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                ) : (
                  <Save className="mr-2 h-4 w-4" />
                )}
                {saveWorksheet.isPending ? "저장 중..." : vgPendingToken !== null ? "단어장·문법 문제 만드는 중..." : "내 라이브러리에 저장"}
              </Button>
            </div>
            
            <Dialog open={saveOpen} onOpenChange={(next) => { if (!saveWorksheet.isPending) setSaveOpen(next); }}>
              <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-xl">
                <DialogHeader>
                  <DialogTitle>라이브러리에 저장</DialogTitle>
                  <DialogDescription>이름과 교재 폴더를 정하세요. 학년·단원 같은 추가 정보는 선택 사항입니다.</DialogDescription>
                </DialogHeader>
                <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); handleSave(); }}>
                  <div className="space-y-2">
                    <Label htmlFor="save-title">워크시트 이름</Label>
                    <Input id="save-title" value={saveTitle} maxLength={200} autoFocus disabled={saveWorksheet.isPending}
                      data-testid="input-save-title" onChange={(e) => { setSaveTitle(e.target.value); setSaveError(null); }} />
                  </div>
                  <FolderPicker id="save-folder" value={saveFolder} disabled={saveWorksheet.isPending}
                    onChange={(f) => { setSaveFolder(f); setSaveError(null); }} />
                  <OptionalClassification idPrefix="save" value={saveCls} disabled={saveWorksheet.isPending}
                    onChange={(n) => { setSaveCls(n); setSaveError(null); }}
                    currentTitle={saveTitle.trim()} onApplySuggestion={(t) => setSaveTitle(t)} />
                  {saveError && <p role="alert" className="text-sm text-destructive">{saveError}</p>}
                  <DialogFooter>
                    <Button type="button" variant="outline" disabled={saveWorksheet.isPending} onClick={() => setSaveOpen(false)}>취소</Button>
                    <Button type="submit" data-testid="button-confirm-save" disabled={saveWorksheet.isPending || !saveTitle.trim()}>
                      {saveWorksheet.isPending ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Save className="mr-2 h-4 w-4" />}
                      {saveWorksheet.isPending ? "저장 중..." : "저장"}
                    </Button>
                  </DialogFooter>
                </form>
              </DialogContent>
            </Dialog>

            <WorksheetResult
              worksheetId={0}
              title={generatedData.title}
              passage={generatedData.passage}
              chunking={generatedData.content.chunking}
              grammar={generatedData.content.grammar}
              vocabulary={generatedData.content.vocabulary}
              syntax={generatedData.content.syntax}
              readingWorkbook={generatedData.content.readingWorkbook}
              essayWorkbook={generatedData.content.essayWorkbook ?? null}
              onGenerateEssay={addPreviewEssay}
              isGeneratingEssay={essayPendingToken !== null && essayPendingToken === previewTokenRef.current}
              questions={generatedData.content.questions}
              vocabGrammar={generatedData.content.vocabGrammar ?? null}
              onGenerateVocabGrammar={() => addPreviewVocabGrammar()}
              isGeneratingVocabGrammar={vgPendingToken !== null && vgPendingToken === previewTokenRef.current}
              onGenerateWordRelations={addPreviewWordRelations}
              isGeneratingWordRelations={generateWordRelations.isPending}
            />
          </div>
        )}
      </div>
    </div>
  );
}
