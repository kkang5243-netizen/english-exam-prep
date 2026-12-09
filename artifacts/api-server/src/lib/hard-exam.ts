// 9번 시험지 "최상" 난이도 규칙과 검사.
// 새 워크시트 생성 프롬프트와, 저장된 워크시트의 시험지 다시 만들기가 같은 규칙을 쓴다.

export const HARD_LEVEL = "최상";
const CIRCLED = ["①", "②", "③", "④", "⑤"];

export const HARD_EXAM_RULES = `DIFFICULTY: 최상 (top 4% of Korean 중2 내신; equal to the hardest school exam questions, 특목고 대비 level).
Students must NOT be able to answer by matching words from the passage. Every question needs inference, paraphrase or applying grammar to new sentences.
- Multiple choice 1-20 — use at least 8 DIFFERENT types from this list, spread across the test:
  빈칸 추론 (the blank is a key idea, choices are paraphrases, not copied words) · 요지/주제/제목 (abstract choices) ·
  내용 일치/불일치 (distractors paraphrase the passage, reverse cause and effect, or are true in general but not stated) ·
  어법상 틀린 것 (5 underlined parts or 5 new sentences) · 어법상 옳은 것의 개수 / 틀린 것의 개수 (choices ① 1개 ~ ⑤ 5개) ·
  문맥상 낱말의 쓰임이 적절하지 않은 것 · 밑줄 친 부분이 의미하는 바(함축 의미) · 주어진 문장이 들어갈 위치 ·
  이어질 글의 순서 (A)-(B)-(C) · 요약문 빈칸 (A)(B)에 들어갈 말 · 밑줄 친 부분과 쓰임이 같은 것 (grammar: to부정사·관계사·that 등) ·
  영영 뜻풀이가 바르지 않은 것 · 본문의 문장을 바르게 바꿔 쓴 것 / 의미가 다른 것.
- Every distractor must be plausible; no joke choices. Avoid "all of the above".
- English choices for 어법·어휘·빈칸·요약·영영 questions; Korean choices are fine for 내용 일치·요지.
- Spread correct answers: each of ①②③④⑤ is the answer 3 to 5 times among questions 1-20, never the same position 3 times in a row.
- Short answer 21-25 (서술형, 고난도): 조건 영작 (given words + 어형 변화 + exact word count), 어법상 틀린 곳 2개 찾아 고쳐 쓰기,
  요약문 완성 (words not copied as is), 문장 전환 (관계대명사·분사·수동태·간접의문문·가정법 등 passage grammar), 영어 질문에 완전한 영어 문장으로 답하기.
- Because there is no separate passage field, put every English text the student needs (the quoted passage part, the underlined parts marked with [brackets], (A)(B)(C) paragraphs, the summary with (A)/(B) blanks) INSIDE "question", after the Korean 발문, separated by a blank line ("\\n\\n").
- "explanation": concise Korean explanation naming why the answer is right AND why the most tempting wrong choice is wrong.`;

type Q = { number: number; type: string; question: string; choices?: string[] | null; answer: string; explanation: string; level?: string };

/** Returns a list of problems; empty means the set is usable. */
export function checkHardExam(questions: Q[]): string[] {
  const problems: string[] = [];
  if (questions.length !== 25) problems.push(`Return exactly 25 questions (got ${questions.length}).`);
  const mc = questions.slice(0, 20);
  const counts = [0, 0, 0, 0, 0];
  mc.forEach((q, i) => {
    if (q.type !== "multiple_choice") { problems.push(`Question ${i + 1} must be multiple_choice.`); return; }
    const choices = q.choices ?? [];
    if (choices.length !== 5) problems.push(`Question ${i + 1} must have exactly 5 choices.`);
    const k = answerIndex(q);
    if (k < 0) problems.push(`Question ${i + 1}'s answer must start with ①-⑤ or match one choice exactly.`);
    else counts[k] += 1;
  });
  questions.slice(20).forEach((q, i) => {
    if (q.type !== "short_answer") problems.push(`Question ${21 + i} must be short_answer.`);
  });
  if (counts.some((c) => c > 6)) problems.push(`Spread the correct answers across ①-⑤ (now ${counts.join("/")}).`);
  return problems.slice(0, 6);
}

function answerIndex(q: Q): number {
  const a = q.answer.trim();
  const byMark = CIRCLED.findIndex((c) => a.startsWith(c));
  if (byMark >= 0) return byMark;
  const strip = (v: string) => v.replace(/^[①②③④⑤]\s*/, "").trim();
  return (q.choices ?? []).findIndex((c) => strip(c) === strip(a));
}

/** Numbers 1-25, labels choices ①-⑤, writes the answer as "③ text", marks the level. */
export function normalizeHardExam<T extends Q>(questions: T[]): T[] {
  return questions.map((q, i) => {
    if (q.type !== "multiple_choice") return { ...q, number: i + 1, choices: null, level: HARD_LEVEL };
    const choices = (q.choices ?? []).slice(0, 5).map((c, k) => `${CIRCLED[k]} ${c.replace(/^[①②③④⑤]\s*/, "").trim()}`);
    const k = answerIndex({ ...q, choices });
    const answer = k >= 0 ? choices[k] : q.answer;
    return { ...q, number: i + 1, choices, answer, level: HARD_LEVEL };
  });
}
