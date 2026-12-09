import { pgTable, serial, text, timestamp, integer, jsonb } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";

export const schoolProfilesTable = pgTable("school_exam_profiles", {
  id: serial("id").primaryKey(),
  region: text("region").notNull(),
  schoolName: text("school_name").notNull(),
  grade: integer("grade").notNull(),
  semester: integer("semester").notNull(),
  examType: text("exam_type").notNull(),
  publisher: text("publisher").notNull(),
  sourceRatio: jsonb("source_ratio").notNull(),
  questionTypeRatio: jsonb("question_type_ratio").notNull(),
  difficultyRatio: jsonb("difficulty_ratio").notNull(),
  defaultQuestionCount: integer("default_question_count").notNull(),
  defaultExamMinutes: integer("default_exam_minutes").notNull(),
  defaultTotalScore: integer("default_total_score").notNull(),
  teacherNotes: text("teacher_notes"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export const mockExamsTable = pgTable("mock_exams", {
  id: serial("id").primaryKey(),
  title: text("title").notNull(),
  status: text("status").notNull().default("draft"),
  config: jsonb("config").notNull(),
  questions: jsonb("questions").notNull(),
  questionCount: integer("question_count").notNull().default(0),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

export const insertSchoolProfileSchema = createInsertSchema(schoolProfilesTable).omit({
  id: true,
  createdAt: true,
});
export type InsertSchoolProfile = z.infer<typeof insertSchoolProfileSchema>;
export type SchoolProfileRow = typeof schoolProfilesTable.$inferSelect;

export const insertMockExamSchema = createInsertSchema(mockExamsTable).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});
export type InsertMockExam = z.infer<typeof insertMockExamSchema>;
export type MockExamRow = typeof mockExamsTable.$inferSelect;
