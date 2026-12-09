/** Keep the practice sheet and its answer key on exactly the same chunk boundaries. */
export function getDisplayChunks(chunks: string[]): string[] {
  const normalized = chunks
    .flatMap((chunk) => chunk.split(/\s*\/\s*/))
    .map((chunk) => chunk.trim())
    .filter(Boolean);

  if (normalized.length !== 1) return normalized;
  const words = normalized[0].split(/\s+/).filter(Boolean);
  if (words.length <= 4) return normalized;

  const groupCount = Math.ceil(words.length / 4);
  const baseSize = Math.floor(words.length / groupCount);
  const extra = words.length % groupCount;
  const result: string[] = [];
  let cursor = 0;
  for (let i = 0; i < groupCount; i += 1) {
    const size = baseSize + (i < extra ? 1 : 0);
    result.push(words.slice(cursor, cursor + size).join(" "));
    cursor += size;
  }
  return result;
}
