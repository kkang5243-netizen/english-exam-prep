import { Router, type IRouter } from "express";
import {
  ListSchoolProfilesResponse,
  CreateSchoolProfileBody,
  UpdateSchoolProfileBody,
  UpdateSchoolProfileParams,
  DeleteSchoolProfileParams,
} from "@workspace/api-zod";
import { db, schoolProfilesTable } from "@workspace/db";
import { asc, eq, sql } from "drizzle-orm";
import { logger } from "../lib/logger";

const router: IRouter = Router();

const DEFAULT_PROFILE = {
  region: "경기도 화성시",
  schoolName: "안화중학교",
  grade: 2,
  semester: 1,
  examType: "1학기 중간고사",
  publisher: "천재교육",
  sourceRatio: { textbook: 50, external: 50 },
  questionTypeRatio: { objective: 70, shortAnswer: 10, essay: 15, writing: 5 },
  difficultyRatio: { basic: 10, midHigh: 35, high: 40, top: 15 },
  defaultQuestionCount: 25,
  defaultExamMinutes: 45,
  defaultTotalScore: 100,
  teacherNotes: "기본 난이도 중상~최상. 교과서·출판사 기반 50% / 외부지문 기반 50% (조정 가능).",
};

export async function seedDefaultSchoolProfile(): Promise<void> {
  try {
    const [row] = await db
      .select({ count: sql<number>`count(*)::int` })
      .from(schoolProfilesTable);
    if ((row?.count ?? 0) === 0) {
      await db.insert(schoolProfilesTable).values(DEFAULT_PROFILE);
      logger.info("Seeded default 안화중학교 school profile");
    }
  } catch (err) {
    logger.error({ err }, "Failed to seed default school profile");
  }
}

function serialize(row: typeof schoolProfilesTable.$inferSelect) {
  return { ...row, createdAt: row.createdAt.toISOString() };
}

router.get("/school-profiles", async (req, res) => {
  try {
    const rows = await db
      .select()
      .from(schoolProfilesTable)
      .orderBy(asc(schoolProfilesTable.id));
    res.json(ListSchoolProfilesResponse.parse(rows.map(serialize)));
  } catch (err) {
    req.log.error({ err }, "Failed to list school profiles");
    res.status(500).json({ error: "Internal server error" });
  }
});

const RATIO_SUM_ERROR = "비율의 합이 100%가 되어야 합니다.";

function ratiosValid(body: {
  sourceRatio: { textbook: number; external: number };
  questionTypeRatio: { objective: number; shortAnswer: number; essay: number; writing: number };
  difficultyRatio: { basic: number; midHigh: number; high: number; top: number };
}): boolean {
  const s = body.sourceRatio;
  const q = body.questionTypeRatio;
  const d = body.difficultyRatio;
  return (
    s.textbook + s.external === 100 &&
    q.objective + q.shortAnswer + q.essay + q.writing === 100 &&
    d.basic + d.midHigh + d.high + d.top === 100
  );
}

router.post("/school-profiles", async (req, res) => {
  const parsed = CreateSchoolProfileBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: "Invalid request body" });
    return;
  }
  if (!ratiosValid(parsed.data)) {
    res.status(400).json({ error: RATIO_SUM_ERROR });
    return;
  }
  try {
    const [row] = await db
      .insert(schoolProfilesTable)
      .values({ ...parsed.data, teacherNotes: parsed.data.teacherNotes ?? null })
      .returning();
    if (!row) {
      res.status(500).json({ error: "Failed to create profile" });
      return;
    }
    res.status(201).json(serialize(row));
  } catch (err) {
    req.log.error({ err }, "Failed to create school profile");
    res.status(500).json({ error: "Internal server error" });
  }
});

router.put("/school-profiles/:id", async (req, res) => {
  const params = UpdateSchoolProfileParams.safeParse({ id: Number(req.params.id) });
  const parsed = UpdateSchoolProfileBody.safeParse(req.body);
  if (!params.success || !parsed.success) {
    res.status(400).json({ error: "Invalid request" });
    return;
  }
  if (!ratiosValid(parsed.data)) {
    res.status(400).json({ error: RATIO_SUM_ERROR });
    return;
  }
  try {
    const [row] = await db
      .update(schoolProfilesTable)
      .set({ ...parsed.data, teacherNotes: parsed.data.teacherNotes ?? null })
      .where(eq(schoolProfilesTable.id, params.data.id))
      .returning();
    if (!row) {
      res.status(404).json({ error: "Profile not found" });
      return;
    }
    res.json(UpdateSchoolProfileResponseSerialize(row));
  } catch (err) {
    req.log.error({ err }, "Failed to update school profile");
    res.status(500).json({ error: "Internal server error" });
  }
});

function UpdateSchoolProfileResponseSerialize(row: typeof schoolProfilesTable.$inferSelect) {
  return serialize(row);
}

router.delete("/school-profiles/:id", async (req, res) => {
  const params = DeleteSchoolProfileParams.safeParse({ id: Number(req.params.id) });
  if (!params.success) {
    res.status(400).json({ error: "Invalid profile ID" });
    return;
  }
  try {
    await db.delete(schoolProfilesTable).where(eq(schoolProfilesTable.id, params.data.id));
    res.status(204).send();
  } catch (err) {
    req.log.error({ err }, "Failed to delete school profile");
    res.status(500).json({ error: "Internal server error" });
  }
});

export default router;
