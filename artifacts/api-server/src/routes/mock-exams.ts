import { Router, type IRouter } from "express";
import {
  GenerateMockExamCandidatesBody,
  GenerateMockExamCandidatesResponse,
  ListMockExamsResponse,
  SaveMockExamBody,
  GetMockExamParams,
  GetMockExamResponse,
  UpdateMockExamBody,
  UpdateMockExamParams,
  UpdateMockExamResponse,
  DeleteMockExamParams,
} from "@workspace/api-zod";
import { db, mockExamsTable, worksheetsTable } from "@workspace/db";
import { desc, eq, inArray } from "drizzle-orm";
import { openai } from "@workspace/integrations-openai-ai-server";
import { liftEmbeddedChoices } from "../lib/embedded-choices";

const router: IRouter = Router();

type MockExamConfig = ReturnType<typeof GenerateMockExamCandidatesBody.parse>["config"];

function ratiosValid(config: MockExamConfig): string | null {
  const s = config.sourceRatio;
  if (s.textbook + s.external !== 100) return "교과서·외부지문 비율의 합이 100%가 되어야 합니다.";
  const q = config.questionTypeRatio;
  if (q.objective + q.shortAnswer + q.essay + q.writing !== 100)
    return "문제 형태 비율의 합이 100%가 되어야 합니다.";
  const d = config.difficultyRatio;
  if (d.basic + d.midHigh + d.high + d.top !== 100)
    return "난이도 비율의 합이 100%가 되어야 합니다.";
  return null;
}

router.post("/mock-exams/generate", async (req, res) => {
  const parsed = GenerateMockExamCandidatesBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: "Invalid request body" });
    return;
  }
  const { title, config } = parsed.data;

  const ratioError = ratiosValid(config);
  if (ratioError) {
    res.status(400).json({ error: ratioError });
    return;
  }

  const worksheetIds = Array.from(new Set(config.worksheetIds));
  const scopeText = (config.scopeText ?? "").trim();
  const isPastExam = config.examStyle === "past_exam";
  const pastExamText = isPastExam ? (config.pastExamText ?? "").trim().slice(0, 20000) : "";
  if (worksheetIds.length === 0 && scopeText.length < 20 && pastExamText.length < 20) {
    res.status(400).json({
      error: isPastExam
        ? "시험 범위 자료 또는 기출 시험지 내용이 필요합니다. 워크시트를 선택하거나 범위 자료·기출문제를 붙여넣어주세요."
        : "시험 범위 자료가 필요합니다. 저장된 워크시트를 선택하거나 범위 자료를 붙여넣어주세요.",
    });
    return;
  }

  try {
    let passagesBlock = "";
    if (worksheetIds.length > 0) {
      const rows = await db
        .select({
          id: worksheetsTable.id,
          title: worksheetsTable.title,
          passage: worksheetsTable.passage,
        })
        .from(worksheetsTable)
        .where(inArray(worksheetsTable.id, worksheetIds));
      if (rows.length !== worksheetIds.length) {
        res.status(400).json({
          error: "선택한 워크시트 중 일부를 찾을 수 없습니다. 목록을 새로고침한 뒤 다시 선택해주세요.",
        });
        return;
      }
      const byId = new Map(rows.map((r) => [r.id, r]));
      passagesBlock = worksheetIds
        .map((id, i) => {
          const r = byId.get(id)!;
          return `[교과서 지문 ${i + 1}] (${r.title})\n${r.passage}`;
        })
        .join("\n\n");
    }

    const total = Math.max(5, Math.min(40, config.totalQuestions));
    const candidateCount = Math.min(60, Math.max(total + 5, Math.round(total * 1.8)));
    const textbookCount = Math.round((candidateCount * config.sourceRatio.textbook) / 100);
    const externalCount = candidateCount - textbookCount;
    const variationSeed = Math.random().toString(36).slice(2, 10);
    const topics =
      config.externalTopics.length > 0
        ? config.externalTopics.join(", ")
        : "과학, 환경, 기술, 문화, 학교생활";

    const q = config.questionTypeRatio;
    const d = config.difficultyRatio;

    const systemPrompt = `당신은 대한민국 중학교 영어 내신 시험을 전문적으로 분석하고 출제하는 교사입니다.
${config.region} ${config.schoolName} 대비용 고난도 모의고사를 제작합니다.
사용자가 입력한 교과서, 출판사, 시험 범위 정보를 최우선으로 사용하세요.
외부지문은 교과서 핵심 문법과 어휘를 연계하되 교과서 문장을 그대로 복제하지 마세요.
문제는 단순 암기보다 문법 적용, 문맥 추론, 문장 구조 분석, 내용 종합, 서술형 영작 능력을 평가하도록 구성하세요.
고난도 문제라고 해서 불필요하게 어려운 단어만 사용하지 마세요. 난이도는 선택지의 정교함, 문장 구조, 추론 단계, 복합 문법 적용으로 조절하세요.
모든 객관식 문제는 정답이 반드시 하나여야 하고, 정답 근거가 지문 또는 출제 범위 안에 명확하게 존재해야 하며, 오답 선택지는 그럴듯하지만 분명한 오류 근거가 있어야 합니다.
문제 생성 후 각 문제의 정답, 근거, 난이도, 모호성 여부를 스스로 검증하여 validation 필드에 기록하세요. 검증에 문제가 있으면 reviewMessage에 교사를 위한 경고와 수정 제안을 한국어로 적으세요.${isPastExam ? `
이번 출제는 "기출문제 만들기"입니다. 실제 ${config.schoolName} 정기고사 시험지와 같은 형식·말투·문항 배열로 출제하여, 학교 시험지(A4 2단 편집)에 그대로 인쇄할 수 있어야 합니다.` : ""}
Your response must be valid JSON only, no markdown, no explanation.`;

    const pastExamBlock = isPastExam
      ? `
=== 기출문제 만들기 (학교 시험지 형식) ===
${pastExamText ? `아래는 이 학교의 실제 기출 시험지입니다. 문항 배열 순서, 유형별 비중, 발문 표현(예: "다음 글의 내용과 일치하지 않는 것은?"), 선택지 길이, 밑줄·빈칸 표기 방식, 서술형 조건 제시 방식, 배점 분포를 최대한 그대로 따라 하되, 문장과 지문 내용은 시험 범위 자료로 새로 만드세요. 기출 문항을 그대로 복제하지 마세요.
--- 기출 시험지 ---
${pastExamText}
--- 끝 ---
` : "학교 기출 시험지가 제공되지 않았으므로 대한민국 중학교 영어 정기고사의 일반적인 형식을 따르세요.\n"}- 선택형(객관식) 문항을 먼저, 서답형(단답형·서술형·영작형) 문항을 뒤에 배치하세요 (number 순서도 이렇게).
- 선택형은 대화문 → 어휘 → 어법 → 독해(내용 일치, 빈칸, 순서, 삽입, 주제) 순으로 실제 학교 시험처럼 배열하세요.
- 밑줄은 (A), (B), ⓐ~ⓔ 처럼 기호로 표시하고, 빈칸은 ________ 로 표시하세요 (서식 태그 사용 금지).
- 서답형 발문에는 [조건]을 줄바꿈하여 명시하세요 (예: "<조건> 1. 주어진 단어를 모두 사용할 것 2. 8단어로 쓸 것").
- 2단 편집에 맞게 지문은 한 단에 들어갈 수 있는 길이(250단어 이하)로 작성하세요.
`
      : "";

    const userPrompt = `"${title}" — ${config.schoolName} ${config.grade}학년 ${config.semester}학기 ${config.examType} 대비 고난도 모의고사의 문제 후보를 생성하세요.
교사가 최종 ${total}문항을 선택할 수 있도록 정확히 ${candidateCount}개의 문제 후보를 만드세요.

출판사: ${config.publisher}
${passagesBlock ? `\n=== 교과서 시험 범위 지문 ===\n${passagesBlock}\n` : ""}${scopeText ? `\n=== 추가 시험 범위 자료 (본문/대화문/문법/단어/프린트) ===\n${scopeText}\n` : ""}
${pastExamBlock}
Variation token: ${variationSeed} — 같은 범위라도 매번 다른 문제를 만드세요.

구성 요건:
1) 자료 출처: 교과서·출판사 기반(sourceType "textbook") ${textbookCount}개, 외부지문 기반(sourceType "external") ${externalCount}개.
   - textbook 문제는 위 시험 범위 자료를 근거로 하되 단순 암기형이 아닌 변형 문제(능동↔수동, 화법 전환, 문장 결합, 어휘 교체, 내용 일치 변형, 순서 재배열 등)로 출제하고, sourceReference에 연계 정보(lesson, grammarPoints, vocabularyPoints, sentenceRef)를 기록하세요.
   - external 문제는 시험 범위의 핵심 문법·어휘를 자연스럽게 포함하는 새로운 영어 지문(주제: ${topics}, 길이 80~250단어)을 작성해 출제하세요. 교과서 문장을 복제하지 말고, 정답 근거가 지문 안에 명확히 존재해야 합니다. sourceReference는 null.
2) 문제 형태 비율(전체 ${candidateCount}개 기준): 객관식(multiple_choice) ${q.objective}%, 단답형(short_answer) ${q.shortAnswer}%, 서술형(essay) ${q.essay}%, 영작형(writing) ${q.writing}%.
   - 객관식은 반드시 ①②③④⑤ 5지선다.
   - essay/writing 문제는 rubric(모범답안 modelAnswer, 필수 요소 requiredElements, 허용 표현 allowedAlternatives, 채점 기준 scoringRubric[{condition, score}])을 반드시 포함. 객관식/단답형은 rubric을 null로.
3) 난이도 비율: basic ${d.basic}%, mid_high ${d.midHigh}%, high ${d.high}%, top ${d.top}%.
4) 고난도 유형 활용: 빈칸 추론, 문장 삽입, 글의 순서, 무관한 문장, 요약문 완성, 지칭 추론, 문맥상 어휘, 어법(밑줄 친 부분 중 틀린 것), 관계사/준동사/수동태/시제/병렬/분사구문/가정법 등, 조건 영작, 문장 전환, 두 문장 결합, 오류 수정 등.
5) 배점(points): 난이도와 형태에 맞게 2~6점 배분 (서술형·영작형이 높음).
6) 여러 문제가 같은 지문을 공유하면 그룹의 첫 문제에만 passage를 넣고 나머지는 passage를 null로, 발문은 "윗글"로 시작.
7) 모든 발문·해설·근거는 한국어, 지문·선택지 영어 표현은 실제 내신 형식.

Respond with this exact JSON structure:
{
  "title": ${JSON.stringify(title)},
  "candidates": [
    {
      "number": 1,
      "sourceType": "textbook",
      "sourceReference": { "publisher": "${config.publisher}", "lesson": "Lesson 3", "grammarPoints": ["관계대명사"], "vocabularyPoints": ["provide"], "sentenceRef": "교과서 본문 4번째 문장" },
      "passage": "English passage or null",
      "category": "어법",
      "format": "multiple_choice",
      "difficulty": "high",
      "question": "다음 중 어법상 옳지 않은 것은?",
      "choices": ["① ...", "② ...", "③ ...", "④ ...", "⑤ ..."],
      "answer": "③",
      "explanation": "정답과 오답의 상세 해설 (한국어)",
      "evidence": "정답 근거",
      "points": 4,
      "rubric": null,
      "reviewStatus": "ai_generated",
      "validation": { "singleCorrectAnswer": true, "evidenceExists": true, "ambiguityDetected": false, "reviewMessage": "" }
    }
  ]
}
- sourceType이 "external"이면 sourceReference는 null.
- format이 "essay" 또는 "writing"이면 choices는 null이고 rubric은 반드시 채우세요.
- 객관식 보기 5개는 반드시 choices 배열에만, 각 항목에 보기 내용 전체를 넣으세요(예: "① (B)-(A)-(C)"). 보기(①~⑤ 줄)를 question이나 passage 안에 쓰지 마세요. 글의 순서·문장 삽입처럼 보기가 짧아도 choices에 넣습니다.
- reviewStatus는 모두 "ai_generated"로 설정하되, 검증에서 문제가 발견된 문항은 "needs_verification"으로 설정하고 reviewMessage를 채우세요.
- number는 1부터 ${candidateCount}까지 순서대로.`;

    const completion = await openai.chat.completions.create({
      model: "gpt-5.4",
      messages: [
        { role: "system", content: systemPrompt },
        { role: "user", content: userPrompt },
      ],
      max_completion_tokens: 32768,
      response_format: { type: "json_object" },
    });

    const rawJson = completion.choices[0]?.message?.content ?? "{}";
    let parsedGen: unknown;
    try {
      parsedGen = JSON.parse(rawJson);
    } catch {
      req.log.error({ rawJson: rawJson.slice(0, 2000) }, "Failed to parse AI mock exam JSON");
      res.status(500).json({ error: "AI returned invalid JSON" });
      return;
    }

    const result = GenerateMockExamCandidatesResponse.safeParse(parsedGen);
    if (!result.success) {
      req.log.error(
        { issues: result.error.issues.slice(0, 10) },
        "AI mock exam response did not match schema"
      );
      res.status(500).json({ error: "AI returned unexpected structure" });
      return;
    }
    if (result.data.candidates.length === 0) {
      res.status(500).json({ error: "AI가 문제 후보를 생성하지 못했습니다. 다시 시도해주세요." });
      return;
    }

    // Enforce format-conditional rules the schema alone cannot express:
    // drop malformed MC questions, flag missing rubrics for teacher review.
    const cleaned = result.data.candidates
      .map((c) => (c.format === "multiple_choice" ? liftEmbeddedChoices(c) : c))
      .filter((c) => c.format !== "multiple_choice" || (c.choices && c.choices.length === 5))
      .map((c) => {
        if ((c.format === "essay" || c.format === "writing") && !c.rubric) {
          return {
            ...c,
            reviewStatus: "needs_verification" as const,
            validation: {
              ...c.validation,
              reviewMessage:
                c.validation.reviewMessage ||
                "채점 기준표가 생성되지 않았습니다. 채점 기준을 직접 작성하거나 문항을 교체하세요.",
            },
          };
        }
        return c;
      });
    if (cleaned.length === 0) {
      res.status(500).json({ error: "AI가 유효한 문제 후보를 생성하지 못했습니다. 다시 시도해주세요." });
      return;
    }
    const normalized = {
      ...result.data,
      candidates: cleaned.map((c, i) => ({ ...c, number: i + 1 })),
    };
    res.json(normalized);
  } catch (err) {
    req.log.error({ err }, "Failed to generate mock exam candidates");
    res.status(500).json({ error: "Failed to generate mock exam candidates" });
  }
});

type QuestionsJson = ReturnType<typeof SaveMockExamBody.parse>["questions"];

function validateSavePayload(data: ReturnType<typeof SaveMockExamBody.parse>): string | null {
  const ratioError = ratiosValid(data.config);
  if (ratioError) return ratioError;
  if (data.status === "final") {
    const unapproved = data.questions.filter((q) => q.reviewStatus !== "approved").length;
    if (unapproved > 0) {
      return `최종 확정하려면 모든 문항이 최종 승인 상태여야 합니다. (미승인 ${unapproved}문항)`;
    }
  }
  for (const q of data.questions) {
    if (q.format === "multiple_choice" && (!q.choices || q.choices.length !== 5)) {
      return `${q.number}번 문항: 객관식은 선택지 5개가 필요합니다.`;
    }
    if ((q.format === "essay" || q.format === "writing") && !q.rubric) {
      return `${q.number}번 문항: 서술형/영작형은 채점 기준표가 필요합니다.`;
    }
  }
  return null;
}

function summarize(row: typeof mockExamsTable.$inferSelect) {
  const config = row.config as { schoolName?: string; examType?: string; totalScore?: number };
  const questions = row.questions as QuestionsJson;
  return {
    id: row.id,
    title: row.title,
    schoolName: config.schoolName ?? "",
    examType: config.examType ?? "",
    status: row.status,
    questionCount: row.questionCount,
    totalScore: questions.reduce((sum, question) => sum + question.points, 0),
    approvedCount: questions.filter((question) => question.reviewStatus === "approved").length,
    createdAt: row.createdAt.toISOString(),
  };
}

function serializeFull(row: typeof mockExamsTable.$inferSelect) {
  return {
    id: row.id,
    title: row.title,
    status: row.status,
    config: row.config,
    questions: row.questions,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  };
}

router.get("/mock-exams", async (req, res) => {
  try {
    const rows = await db.select().from(mockExamsTable).orderBy(desc(mockExamsTable.createdAt));
    res.json(ListMockExamsResponse.parse(rows.map(summarize)));
  } catch (err) {
    req.log.error({ err }, "Failed to list mock exams");
    res.status(500).json({ error: "Internal server error" });
  }
});

router.post("/mock-exams", async (req, res) => {
  const parsed = SaveMockExamBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: "Invalid request body" });
    return;
  }
  const saveError = validateSavePayload(parsed.data);
  if (saveError) {
    res.status(400).json({ error: saveError });
    return;
  }
  const { title, status, config, questions } = parsed.data;
  try {
    const [row] = await db
      .insert(mockExamsTable)
      .values({
        title,
        status,
        config: config as unknown as Record<string, unknown>,
        questions: questions.map((question, i) => ({
          ...question,
          number: i + 1,
        })) as unknown as Record<string, unknown>[],
        questionCount: questions.length,
      })
      .returning();
    if (!row) {
      res.status(500).json({ error: "Failed to save mock exam" });
      return;
    }
    res.status(201).json(GetMockExamResponse.parse(serializeFull(row)));
  } catch (err) {
    req.log.error({ err }, "Failed to save mock exam");
    res.status(500).json({ error: "Internal server error" });
  }
});

router.get("/mock-exams/:id", async (req, res) => {
  const params = GetMockExamParams.safeParse({ id: Number(req.params.id) });
  if (!params.success) {
    res.status(400).json({ error: "Invalid mock exam ID" });
    return;
  }
  try {
    const [row] = await db.select().from(mockExamsTable).where(eq(mockExamsTable.id, params.data.id));
    if (!row) {
      res.status(404).json({ error: "Mock exam not found" });
      return;
    }
    res.json(GetMockExamResponse.parse(serializeFull(row)));
  } catch (err) {
    req.log.error({ err }, "Failed to get mock exam");
    res.status(500).json({ error: "Internal server error" });
  }
});

router.put("/mock-exams/:id", async (req, res) => {
  const params = UpdateMockExamParams.safeParse({ id: Number(req.params.id) });
  const parsed = UpdateMockExamBody.safeParse(req.body);
  if (!params.success || !parsed.success) {
    res.status(400).json({ error: "Invalid request" });
    return;
  }
  const updateError = validateSavePayload(parsed.data);
  if (updateError) {
    res.status(400).json({ error: updateError });
    return;
  }
  const { title, status, config, questions } = parsed.data;
  try {
    const [row] = await db
      .update(mockExamsTable)
      .set({
        title,
        status,
        config: config as unknown as Record<string, unknown>,
        questions: questions.map((question, i) => ({
          ...question,
          number: i + 1,
        })) as unknown as Record<string, unknown>[],
        questionCount: questions.length,
        updatedAt: new Date(),
      })
      .where(eq(mockExamsTable.id, params.data.id))
      .returning();
    if (!row) {
      res.status(404).json({ error: "Mock exam not found" });
      return;
    }
    res.json(UpdateMockExamResponse.parse(serializeFull(row)));
  } catch (err) {
    req.log.error({ err }, "Failed to update mock exam");
    res.status(500).json({ error: "Internal server error" });
  }
});

router.delete("/mock-exams/:id", async (req, res) => {
  const params = DeleteMockExamParams.safeParse({ id: Number(req.params.id) });
  if (!params.success) {
    res.status(400).json({ error: "Invalid mock exam ID" });
    return;
  }
  try {
    await db.delete(mockExamsTable).where(eq(mockExamsTable.id, params.data.id));
    res.status(204).send();
  } catch (err) {
    req.log.error({ err }, "Failed to delete mock exam");
    res.status(500).json({ error: "Internal server error" });
  }
});

export default router;
