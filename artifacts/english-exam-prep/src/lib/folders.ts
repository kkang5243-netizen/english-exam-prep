import type { QueryClient } from "@tanstack/react-query";
import {
  getListWorksheetFoldersQueryKey, getListWorksheetsQueryKey, getGetWorksheetStatsQueryKey, getGetWorksheetQueryKey,
} from "@workspace/api-client-react";

export function apiErrorMessage(err: unknown): string | undefined {
  if (typeof err === "object" && err !== null && "data" in err) {
    return (err as { data?: { error?: string } }).data?.error;
  }
  return undefined;
}

export function apiStatus(err: unknown): number | undefined {
  if (typeof err === "object" && err !== null && "status" in err) {
    const s = (err as { status?: unknown }).status;
    return typeof s === "number" ? s : undefined;
  }
  return undefined;
}

export async function refreshLibrary(qc: QueryClient, worksheetIds: number[] = []) {
  await Promise.all([
    qc.invalidateQueries({ queryKey: getListWorksheetFoldersQueryKey() }),
    qc.invalidateQueries({ queryKey: getListWorksheetsQueryKey() }),
    qc.invalidateQueries({ queryKey: getGetWorksheetStatsQueryKey() }),
    ...worksheetIds.map((id) => qc.invalidateQueries({ queryKey: getGetWorksheetQueryKey(id) })),
  ]);
}

export function folderHref(folderId: number | null | undefined) {
  return folderId == null ? "/worksheets?folder=unfiled" : `/worksheets?folder=${folderId}`;
}
