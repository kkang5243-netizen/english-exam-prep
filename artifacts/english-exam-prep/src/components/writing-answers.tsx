import type { ChunkItem } from "@workspace/api-client-react";
import { getDisplayChunks } from "../lib/writing-practice";

export function WritingAnswers({ title, chunking }: { title: string; chunking: ChunkItem[] }) {
  return (
    <section className="space-y-6" data-testid="writing-answer-key">
      <div className="border-b-2 border-black pb-4">
        <h2 className="text-xl font-bold text-gray-900">12. 쓰기 연습 정답지</h2>
        <p className="mt-1 font-semibold text-gray-800">{title}</p>
        <p className="mt-2 text-sm text-gray-600">
          교사용 빠른 채점 · 8번 쓰기 연습과 같은 문항·단계 순서입니다. /는 청크 구분 표시입니다.
        </p>
      </div>
      {chunking.length === 0 && <p className="text-sm text-gray-500">쓰기 연습 문장이 없습니다.</p>}
      {chunking.map((item, index) => {
        const chunks = getDisplayChunks(item.chunks);
        return (
          <div key={`${index}-${item.sentence}`} className="space-y-2">
            <div className="pdf-block break-inside-avoid border-b border-gray-300 pb-2">
              <h3 className="font-bold text-gray-900">문항 {index + 1}</h3>
              <p className="mt-1 text-sm leading-relaxed text-gray-700">{item.korean}</p>
            </div>
            {chunks.map((_, step) => (
              <div key={step} className="pdf-block break-inside-avoid grid grid-cols-[72px_minmax(0,1fr)] gap-3 border-b border-gray-200 py-2 text-sm">
                <span className="font-semibold text-gray-600">{step + 1}단계</span>
                <p lang="en" className="min-w-0 break-words leading-relaxed text-gray-900">
                  {chunks.slice(0, step + 1).join(" / ")}
                </p>
              </div>
            ))}
            <div className="pdf-block break-inside-avoid grid grid-cols-[72px_minmax(0,1fr)] gap-3 rounded-md border border-violet-200 bg-violet-50/50 p-3 text-sm">
              <span className="font-bold text-violet-800">한 번 더<br />완성 문장</span>
              <p lang="en" className="min-w-0 break-words font-semibold leading-relaxed text-gray-900">{item.sentence}</p>
            </div>
          </div>
        );
      })}
    </section>
  );
}
