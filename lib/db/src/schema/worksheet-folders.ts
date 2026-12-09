import { pgTable, serial, text, timestamp } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";

export const worksheetFoldersTable = pgTable("worksheet_folders", {
  id: serial("id").primaryKey(),
  name: text("name").notNull().unique(),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export const insertWorksheetFolderSchema = createInsertSchema(worksheetFoldersTable).omit({ id: true, createdAt: true });
export type InsertWorksheetFolder = z.infer<typeof insertWorksheetFolderSchema>;
export type WorksheetFolderRow = typeof worksheetFoldersTable.$inferSelect;
