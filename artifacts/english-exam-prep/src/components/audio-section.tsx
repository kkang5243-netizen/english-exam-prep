import { useEffect, useMemo, useRef, useState } from "react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Play, Pause, Square, Volume2, Repeat, Download, Loader2 } from "lucide-react";
import { ChunkItem } from "@workspace/api-client-react";

interface AudioSectionProps {
  worksheetId: number;
  title: string;
  passage: string;
  chunking: ChunkItem[];
}

const SERVER_VOICES = [
  { id: "alloy", label: "Alloy (중성)" },
  { id: "nova", label: "Nova (밝은 여성)" },
  { id: "shimmer", label: "Shimmer (부드러운 여성)" },
  { id: "echo", label: "Echo (남성)" },
  { id: "onyx", label: "Onyx (깊은 남성)" },
  { id: "fable", label: "Fable (영국식)" },
] as const;

interface Sentence {
  index: number;
  text: string;
  korean?: string;
}

function splitSentences(passage: string, chunking: ChunkItem[]): Sentence[] {
  // Prefer chunking-based sentences (have Korean translations)
  if (chunking.length > 0) {
    return chunking.map((c, i) => ({
      index: i,
      text: c.chunks.join(" ").replace(/\s+/g, " ").trim(),
      korean: c.korean,
    }));
  }
  // Fallback: split by punctuation
  const parts = passage
    .replace(/\n+/g, " ")
    .split(/(?<=[.!?])\s+/)
    .map((s) => s.trim())
    .filter(Boolean);
  return parts.map((text, index) => ({ index, text }));
}

const SPEEDS = [0.7, 0.85, 1.0, 1.15];

export function AudioSection({ worksheetId, title, passage, chunking }: AudioSectionProps) {
  const sentences = useMemo(() => splitSentences(passage, chunking), [passage, chunking]);

  const [supported, setSupported] = useState(true);
  const [voices, setVoices] = useState<SpeechSynthesisVoice[]>([]);
  const [voiceURI, setVoiceURI] = useState<string>("");
  const [rate, setRate] = useState(1.0);
  const [activeIndex, setActiveIndex] = useState<number | null>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [mode, setMode] = useState<"all" | "loop">("all");

  const [downloadVoice, setDownloadVoice] = useState<(typeof SERVER_VOICES)[number]["id"]>("alloy");
  const [isDownloading, setIsDownloading] = useState(false);
  const [downloadError, setDownloadError] = useState<string | null>(null);

  const canDownload = worksheetId > 0;

  const handleDownloadMp3 = async () => {
    if (!canDownload) return;
    setIsDownloading(true);
    setDownloadError(null);
    try {
      const res = await fetch(`/api/worksheets/${worksheetId}/audio?voice=${downloadVoice}`, {
        method: "POST",
      });
      if (!res.ok) {
        const msg = await res.text().catch(() => "");
        throw new Error(msg || `요청 실패 (${res.status})`);
      }
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `${title || "worksheet"}_${downloadVoice}.mp3`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
    } catch (err) {
      const msg = err instanceof Error ? err.message : "다운로드에 실패했습니다.";
      setDownloadError(msg);
    } finally {
      setIsDownloading(false);
    }
  };

  // Refs to track current playback intent without stale closures
  const playStateRef = useRef<{
    cancelled: boolean;
    mode: "all" | "loop";
    startIndex: number;
    loopIndex?: number;
  }>({ cancelled: false, mode: "all", startIndex: 0 });

  useEffect(() => {
    if (typeof window === "undefined" || !("speechSynthesis" in window)) {
      setSupported(false);
      return;
    }
    const loadVoices = () => {
      const all = window.speechSynthesis.getVoices();
      const english = all.filter((v) => v.lang.toLowerCase().startsWith("en"));
      const list = english.length > 0 ? english : all;
      setVoices(list);
      setVoiceURI((prev) => {
        if (prev && list.some((v) => v.voiceURI === prev)) return prev;
        // Prefer en-US > en-GB > first English
        const preferred =
          list.find((v) => v.lang.toLowerCase() === "en-us") ||
          list.find((v) => v.lang.toLowerCase() === "en-gb") ||
          list[0];
        return preferred?.voiceURI || "";
      });
    };
    loadVoices();
    window.speechSynthesis.onvoiceschanged = loadVoices;
    return () => {
      window.speechSynthesis.onvoiceschanged = null;
      window.speechSynthesis.cancel();
    };
  }, []);

  const stop = () => {
    playStateRef.current.cancelled = true;
    window.speechSynthesis.cancel();
    setIsPlaying(false);
    setActiveIndex(null);
  };

  const speakSentence = (index: number): Promise<void> => {
    return new Promise((resolve) => {
      const s = sentences[index];
      if (!s) {
        resolve();
        return;
      }
      const utter = new SpeechSynthesisUtterance(s.text);
      const voice = voices.find((v) => v.voiceURI === voiceURI);
      if (voice) {
        utter.voice = voice;
        utter.lang = voice.lang;
      } else {
        utter.lang = "en-US";
      }
      utter.rate = rate;
      utter.pitch = 1.0;
      utter.onstart = () => setActiveIndex(index);
      utter.onend = () => resolve();
      utter.onerror = () => resolve();
      window.speechSynthesis.speak(utter);
    });
  };

  const playFrom = async (startIndex: number, playMode: "all" | "loop") => {
    if (!supported) return;
    window.speechSynthesis.cancel();
    playStateRef.current = {
      cancelled: false,
      mode: playMode,
      startIndex,
      loopIndex: playMode === "loop" ? startIndex : undefined,
    };
    setIsPlaying(true);

    if (playMode === "loop") {
      while (!playStateRef.current.cancelled) {
        await speakSentence(startIndex);
        if (playStateRef.current.cancelled) break;
        // small pause between repeats
        await new Promise((r) => setTimeout(r, 400));
      }
    } else {
      for (let i = startIndex; i < sentences.length; i++) {
        if (playStateRef.current.cancelled) break;
        await speakSentence(i);
        if (playStateRef.current.cancelled) break;
        await new Promise((r) => setTimeout(r, 200));
      }
    }

    if (!playStateRef.current.cancelled) {
      setIsPlaying(false);
      setActiveIndex(null);
    }
  };

  const handlePlayAll = () => {
    setMode("all");
    void playFrom(0, "all");
  };

  const handlePauseResume = () => {
    if (!supported) return;
    if (window.speechSynthesis.paused) {
      window.speechSynthesis.resume();
      setIsPlaying(true);
    } else if (window.speechSynthesis.speaking) {
      window.speechSynthesis.pause();
      setIsPlaying(false);
    }
  };

  const handleSentenceClick = (index: number) => {
    setMode("all");
    void playFrom(index, "all");
  };

  const handleLoopSentence = (index: number) => {
    setMode("loop");
    void playFrom(index, "loop");
  };

  if (!supported) {
    return (
      <div className="space-y-4">
        <div className="p-6 border rounded-lg bg-amber-50 border-amber-200 text-amber-900">
          <p className="font-bold mb-2">이 브라우저는 음성 재생을 지원하지 않습니다</p>
          <p className="text-sm">
            Chrome, Edge, Safari 등 최신 브라우저에서 열어주세요. 모바일에서는 무음 모드를 해제하고
            다시 시도해주세요.
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="space-y-4">
        <div className="flex items-center gap-2">
          <Volume2 className="h-5 w-5 text-primary" />
          <h4 className="font-bold text-xl text-gray-900">본문 듣기</h4>
          <Badge variant="outline" className="ml-2">
            {sentences.length}문장
          </Badge>
        </div>
        <p className="text-sm text-gray-600">
          전체를 재생하거나 문장을 클릭해 그 부분부터 들을 수 있습니다. 반복 버튼을 누르면 해당
          문장만 계속 반복 재생됩니다.
        </p>
      </div>

      <Card className="border-2 border-primary/30 bg-primary/5">
        <CardContent className="p-5 space-y-3">
          <div className="flex items-center gap-2">
            <Download className="h-4 w-4 text-primary" />
            <h5 className="font-bold text-gray-900">MP3 파일로 저장 (고음질 원어민 음성)</h5>
          </div>
          <p className="text-sm text-gray-600">
            {canDownload
              ? "서버에서 원어민 수준의 음성으로 생성한 MP3 파일을 다운로드할 수 있습니다. 본문이 길면 10~30초 정도 걸릴 수 있습니다."
              : "MP3 다운로드는 워크시트를 라이브러리에 저장한 뒤 사용할 수 있습니다."}
          </p>
          <div className="flex flex-wrap items-center gap-3">
            <select
              value={downloadVoice}
              onChange={(e) =>
                setDownloadVoice(e.target.value as (typeof SERVER_VOICES)[number]["id"])
              }
              disabled={isDownloading || !canDownload}
              className="text-sm border border-gray-300 rounded-md px-3 py-2 bg-white disabled:opacity-60"
            >
              {SERVER_VOICES.map((v) => (
                <option key={v.id} value={v.id}>
                  {v.label}
                </option>
              ))}
            </select>
            <Button onClick={handleDownloadMp3} disabled={isDownloading || !canDownload} className="gap-2">
              {isDownloading ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Download className="h-4 w-4" />
              )}
              {isDownloading ? "MP3 생성 중..." : "MP3 다운로드"}
            </Button>
          </div>
          {downloadError && (
            <p className="text-sm text-red-600 font-medium">{downloadError}</p>
          )}
        </CardContent>
      </Card>

      <Card className="border-2">
        <CardContent className="p-5 space-y-4">
          <div className="flex flex-wrap items-center gap-3">
            {!isPlaying ? (
              <Button onClick={handlePlayAll} size="lg" className="gap-2">
                <Play className="h-4 w-4" />
                전체 재생
              </Button>
            ) : (
              <Button onClick={handlePauseResume} size="lg" variant="secondary" className="gap-2">
                <Pause className="h-4 w-4" />
                일시정지
              </Button>
            )}
            <Button onClick={stop} size="lg" variant="outline" className="gap-2">
              <Square className="h-4 w-4" />
              정지
            </Button>
            {window.speechSynthesis.paused && (
              <Button onClick={handlePauseResume} size="lg" variant="secondary">
                다시 재생
              </Button>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-4 pt-2 border-t">
            <div className="flex items-center gap-2">
              <span className="text-sm font-semibold text-gray-700">속도</span>
              <div className="flex gap-1">
                {SPEEDS.map((s) => (
                  <button
                    key={s}
                    onClick={() => setRate(s)}
                    className={`px-3 py-1 rounded-md text-xs font-bold border transition-colors ${
                      rate === s
                        ? "bg-primary text-white border-primary"
                        : "bg-white text-gray-700 border-gray-300 hover:bg-gray-50"
                    }`}
                  >
                    {s.toFixed(2)}x
                  </button>
                ))}
              </div>
            </div>

            {voices.length > 0 && (
              <div className="flex items-center gap-2">
                <span className="text-sm font-semibold text-gray-700">음성</span>
                <select
                  value={voiceURI}
                  onChange={(e) => setVoiceURI(e.target.value)}
                  className="text-sm border border-gray-300 rounded-md px-2 py-1 bg-white max-w-[260px]"
                >
                  {voices.map((v) => (
                    <option key={v.voiceURI} value={v.voiceURI}>
                      {v.name} ({v.lang})
                    </option>
                  ))}
                </select>
              </div>
            )}

            {mode === "loop" && (
              <Badge className="gap-1 bg-amber-100 text-amber-800 border-amber-200 border">
                <Repeat className="h-3 w-3" />
                구간 반복 중
              </Badge>
            )}
          </div>
        </CardContent>
      </Card>

      <div className="space-y-3">
        {sentences.map((s, i) => {
          const active = activeIndex === i;
          return (
            <div
              key={i}
              className={`group rounded-lg border p-4 transition-all ${
                active
                  ? "border-primary bg-primary/5 shadow-sm"
                  : "border-gray-200 bg-white hover:border-gray-300"
              }`}
            >
              <div className="flex items-start gap-3">
                <div
                  className={`shrink-0 w-8 h-8 rounded-full flex items-center justify-center font-bold text-sm ${
                    active ? "bg-primary text-white" : "bg-primary/10 text-primary"
                  }`}
                >
                  {i + 1}
                </div>
                <div className="flex-1 space-y-2">
                  <p className="text-lg font-serif leading-relaxed text-gray-900">{s.text}</p>
                  {s.korean && (
                    <p className="text-sm text-gray-600">{s.korean}</p>
                  )}
                </div>
                <div className="flex gap-1 opacity-70 group-hover:opacity-100 transition-opacity">
                  <Button
                    size="sm"
                    variant="ghost"
                    onClick={() => handleSentenceClick(i)}
                    title="이 문장부터 재생"
                    className="h-8 w-8 p-0"
                  >
                    <Play className="h-4 w-4" />
                  </Button>
                  <Button
                    size="sm"
                    variant="ghost"
                    onClick={() => handleLoopSentence(i)}
                    title="이 문장만 반복"
                    className="h-8 w-8 p-0"
                  >
                    <Repeat className="h-4 w-4" />
                  </Button>
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
