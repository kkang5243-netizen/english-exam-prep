import { Router, type IRouter } from "express";
import {
  ListExamsResponse,
  SaveExamBody,
  GetExamParams,
  GetExamResponse,
  DeleteExamParams,
} from "@workspace/api-zod";
import { db, examsTable } from "@workspace/db";
import { desc, eq } from "drizzle-orm";

const router: IRouter = Router();

router.get("/exams", async (req, res) => {
  try {
    const rows = await db
      .select({
        id: examsTable.id,
        title: examsTable.title,
        examType: examsTable.examType,
        questionCount: examsTable.questionCount,
        createdAt: examsTable.createdAt,
      })
      .from(examsTable)
      .orderBy(desc(examsTable.createdAt));

    const result = ListExamsResponse.parse(
      rows.map((r) => ({ ...r, createdAt: r.createdAt.toISOString() }))
    );
    res.json(result);
  } catch (err) {
    req.log.error({ err }, "Failed to list exams");
    res.status(500).json({ error: "Internal server error" });
  }
});

router.post("/exams", async (req, res) => {
  const parsed = SaveExamBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: "Invalid request body" });
    return;
  }

  const { title, examType, questions } = parsed.data;

  try {
    const [row] = await db
      .insert(examsTable)
      .values({
        title,
        examType,
        questions: questions as unknown as Record<string, unknown>[],
        questionCount: questions.length,
      })
      .returning();

    if (!row) {
      res.status(500).json({ error: "Failed to save exam" });
      return;
    }

    res.status(201).json({
      ...row,
      createdAt: row.createdAt.toISOString(),
    });
  } catch (err) {
    req.log.error({ err }, "Failed to save exam");
    res.status(500).json({ error: "Internal server error" });
  }
});

router.get("/exams/:id", async (req, res) => {
  const params = GetExamParams.safeParse({ id: Number(req.params.id) });
  if (!params.success) {
    res.status(400).json({ error: "Invalid exam ID" });
    return;
  }

  try {
    const [row] = await db
      .select()
      .from(examsTable)
      .where(eq(examsTable.id, params.data.id));

    if (!row) {
      res.status(404).json({ error: "Exam not found" });
      return;
    }

    const result = GetExamResponse.parse({
      ...row,
      createdAt: row.createdAt.toISOString(),
    });

    res.json(result);
  } catch (err) {
    req.log.error({ err }, "Failed to get exam");
    res.status(500).json({ error: "Internal server error" });
  }
});

router.delete("/exams/:id", async (req, res) => {
  const params = DeleteExamParams.safeParse({ id: Number(req.params.id) });
  if (!params.success) {
    res.status(400).json({ error: "Invalid exam ID" });
    return;
  }

  try {
    await db.delete(examsTable).where(eq(examsTable.id, params.data.id));
    res.status(204).send();
  } catch (err) {
    req.log.error({ err }, "Failed to delete exam");
    res.status(500).json({ error: "Internal server error" });
  }
});

export default router;
