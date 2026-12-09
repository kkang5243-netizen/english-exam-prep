import { pgTable, serial, text, timestamp, integer, jsonb } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";
import { worksheetFoldersTable } from "./worksheet-folders";

export const worksheetsTable = pgTable("worksheets", {
  id: serial("id").primaryKey(),
  title: text("title").notNull(),
  classification: jsonb("classification"),
  folderId: integer("folder_id").references(() => worksheetFoldersTable.id, { onDelete: "restrict" }),
  passage: text("passage").notNull(),
  chunking: jsonb("chunking").notNull(),
  grammar: jsonb("grammar").notNull(),
  vocabulary: jsonb("vocabulary").notNull().default([]),
  syntax: jsonb("syntax").notNull().default([]),
  readingWorkbook: jsonb("reading_workbook"),
  essayWorkbook: jsonb("essay_workbook"),
  vocabGrammar: jsonb("vocab_grammar"),
  questions: jsonb("questions").notNull(),
  questionCount: integer("question_count").notNull().default(0),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export const insertWorksheetSchema = createInsertSchema(worksheetsTable).omit({ id: true, createdAt: true });
export type InsertWorksheet = z.infer<typeof insertWorksheetSchema>;
export type WorksheetRow = typeof worksheetsTable.$inferSelect;
