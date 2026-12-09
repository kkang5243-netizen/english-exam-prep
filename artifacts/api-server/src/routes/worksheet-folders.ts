import { Router, type IRouter } from "express";
import {
  CreateWorksheetFolderBody, RenameWorksheetFolderBody, RenameWorksheetFolderParams,
  DeleteWorksheetFolderParams, MoveWorksheetsToFolderBody, ListWorksheetFoldersResponse,
} from "@workspace/api-zod";
import { db, worksheetFoldersTable, worksheetsTable } from "@workspace/db";
import { asc, eq, inArray } from "drizzle-orm";

const router: IRouter = Router();

function errorCode(error: unknown) {
  const e = error as { code?: string; cause?: { code?: string } };
  return e?.code ?? e?.cause?.code;
}

function nameBody(body: { name?: unknown } | null | undefined) {
  return { name: typeof body?.name === "string" ? body.name.trim() : body?.name };
}

router.get("/worksheet-folders", async (req, res) => {
  try {
    const folders = await db.select().from(worksheetFoldersTable).orderBy(asc(worksheetFoldersTable.name));
    res.json(ListWorksheetFoldersResponse.parse(folders.map((folder) => ({
      ...folder, createdAt: folder.createdAt.toISOString(),
    }))));
  } catch (err) {
    req.log.error({ err }, "Failed to list textbook folders");
    res.status(500).json({ error: "교재 폴더를 불러오지 못했습니다." });
  }
});

router.post("/worksheet-folders", async (req, res) => {
  const body = CreateWorksheetFolderBody.safeParse(nameBody(req.body));
  if (!body.success) {
    res.status(400).json({ error: "교재 이름을 1~120자로 입력해주세요." });
    return;
  }
  try {
    const [folder] = await db.insert(worksheetFoldersTable).values(body.data).returning();
    res.status(201).json({ ...folder, createdAt: folder.createdAt.toISOString() });
  } catch (err) {
    if (errorCode(err) === "23505") {
      res.status(409).json({ error: "같은 이름의 교재 폴더가 이미 있습니다." });
      return;
    }
    req.log.error({ err }, "Failed to create textbook folder");
    res.status(500).json({ error: "교재 폴더를 만들지 못했습니다." });
  }
});

// Move membership only. A failed batch never moves just part of the selection.
router.post("/worksheet-folders/move", async (req, res) => {
  const body = MoveWorksheetsToFolderBody.safeParse(req.body);
  if (!body.success) {
    res.status(400).json({ error: "이동할 자료와 올바른 교재 폴더를 선택해주세요." });
    return;
  }
  const ids = [...new Set(body.data.worksheetIds)];
  try {
    const result = await db.transaction(async (tx) => {
      if (body.data.folderId !== null) {
        const [folder] = await tx.select({ id: worksheetFoldersTable.id }).from(worksheetFoldersTable)
          .where(eq(worksheetFoldersTable.id, body.data.folderId));
        if (!folder) return { error: "대상 교재 폴더를 찾을 수 없습니다." };
      }
      const existing = await tx.select({ id: worksheetsTable.id }).from(worksheetsTable)
        .where(inArray(worksheetsTable.id, ids));
      if (existing.length !== ids.length) return { error: "선택한 자료 중 찾을 수 없는 워크시트가 있습니다. 새로고침 후 다시 선택해주세요." };
      const moved = await tx.update(worksheetsTable).set({ folderId: body.data.folderId })
        .where(inArray(worksheetsTable.id, ids)).returning({ id: worksheetsTable.id });
      if (moved.length !== ids.length) throw new Error("Worksheet selection changed during move");
      return { movedCount: moved.length };
    });
    if (result.error) {
      res.status(404).json({ error: result.error });
      return;
    }
    res.json({ movedCount: result.movedCount });
  } catch (err) {
    if (errorCode(err) === "23503") {
      res.status(409).json({ error: "교재 폴더가 변경되었습니다. 새로고침 후 다시 선택해주세요." });
      return;
    }
    req.log.error({ err }, "Failed to move worksheets to textbook folder");
    res.status(500).json({ error: "자료를 이동하지 못했습니다. 기존 자료는 유지됩니다." });
  }
});

router.patch("/worksheet-folders/:id", async (req, res) => {
  const params = RenameWorksheetFolderParams.safeParse({ id: Number(req.params.id) });
  const body = RenameWorksheetFolderBody.safeParse(nameBody(req.body));
  if (!params.success || !Number.isSafeInteger(params.data.id) || !body.success) {
    res.status(400).json({ error: "올바른 폴더 번호와 교재 이름(1~120자)을 입력해주세요." });
    return;
  }
  try {
    const [folder] = await db.update(worksheetFoldersTable).set(body.data)
      .where(eq(worksheetFoldersTable.id, params.data.id)).returning();
    if (!folder) {
      res.status(404).json({ error: "교재 폴더를 찾을 수 없습니다." });
      return;
    }
    res.json({ ...folder, createdAt: folder.createdAt.toISOString() });
  } catch (err) {
    if (errorCode(err) === "23505") {
      res.status(409).json({ error: "같은 이름의 교재 폴더가 이미 있습니다." });
      return;
    }
    req.log.error({ err }, "Failed to rename textbook folder");
    res.status(500).json({ error: "교재 폴더 이름을 변경하지 못했습니다." });
  }
});

router.delete("/worksheet-folders/:id", async (req, res) => {
  const params = DeleteWorksheetFolderParams.safeParse({ id: Number(req.params.id) });
  if (!params.success || !Number.isSafeInteger(params.data.id)) {
    res.status(400).json({ error: "올바른 교재 폴더 번호가 아닙니다." });
    return;
  }
  try {
    const deleted = await db.delete(worksheetFoldersTable).where(eq(worksheetFoldersTable.id, params.data.id))
      .returning({ id: worksheetFoldersTable.id });
    if (!deleted.length) {
      res.status(404).json({ error: "교재 폴더를 찾을 수 없습니다." });
      return;
    }
    res.status(204).send();
  } catch (err) {
    if (errorCode(err) === "23503") {
      res.status(409).json({ error: "자료가 있는 폴더는 삭제할 수 없습니다. 자료를 다른 폴더로 옮긴 뒤 삭제해주세요." });
      return;
    }
    req.log.error({ err }, "Failed to delete textbook folder");
    res.status(500).json({ error: "교재 폴더를 삭제하지 못했습니다." });
  }
});

export default router;
