/**
 * Some AI-generated multiple-choice questions put the real options ("① (A)-(B)-(C)")
 * inside the passage or question text and leave `choices` as bare markers or blanks.
 * Rendering both shows the options twice, once with empty ①~⑤ rows. This moves the
 * five embedded option lines into `choices` so every view renders them once.
 * Same logic as artifacts/english-exam-prep/src/lib/embedded-choices.ts; keep both in sync.
 */
const CIRCLED = ["①", "②", "③", "④", "⑤"];
const OPTION_LINE = /^\s*([①②③④⑤])\s*(.*)$/;

type ChoiceFields = { question: string; passage?: string | null; choices?: string[] | null };

function isBare(choice: string) {
  return /^\s*[①②③④⑤]?\s*$/.test(choice);
}

function takeOptionLines(text: string) {
  const lines = text.replace(/\r\n?/g, "\n").split("\n");
  const found: string[] = [];
  const rest: string[] = [];
  for (const line of lines) {
    const m = line.match(OPTION_LINE);
    if (m && m[1] === CIRCLED[found.length] && m[2].trim()) found.push(m[2].trim());
    else rest.push(line);
  }
  return { found, rest: rest.join("\n").replace(/\n{3,}/g, "\n\n").trimEnd() };
}

export function liftEmbeddedChoices<T extends ChoiceFields>(q: T): T {
  const choices = q.choices ?? [];
  if (choices.length > 0 && !choices.every(isBare)) return q;
  for (const field of ["passage", "question"] as const) {
    const text = q[field];
    if (!text) continue;
    const { found, rest } = takeOptionLines(text);
    if (found.length === 5) return { ...q, [field]: rest, choices: found };
  }
  return q;
}
