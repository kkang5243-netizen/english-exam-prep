import fontStyles from "./pdf-fonts.css?inline";

const FONT_SAMPLE = "한글 영어 학습 단어 뜻 읽기 ABC abc 0123456789 ①②③④⑤";
const PDF_WEIGHTS = [400, 500, 600, 700, 800, 900];

/** Load before layout as well as in the capture iframe; fonts.ready alone misses hidden text. */
export async function ensurePdfFonts(doc: Document = document): Promise<void> {
  // Inject into each actual document, including html2canvas's iframe.
  // This cannot depend on a cached or delayed global production stylesheet.
  let style = doc.head.querySelector<HTMLStyleElement>("style[data-pdf-fonts]");
  if (!style) {
    style = doc.createElement("style");
    style.dataset.pdfFonts = "";
    doc.head.appendChild(style);
  }
  if (style.textContent !== fontStyles) style.textContent = fontStyles;
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    await Promise.race([
      Promise.all(PDF_WEIGHTS.map(async (weight) => {
        const faces = await doc.fonts.load(`${weight} 14px "Worksheet PDF"`, FONT_SAMPLE);
        if (!faces.length || !doc.fonts.check(`${weight} 14px "Worksheet PDF"`, FONT_SAMPLE)) {
          throw new Error("PDF용 한글 폰트를 불러오지 못했습니다. 다시 시도해주세요.");
        }
      })),
      new Promise<never>((_, reject) => {
        timer = setTimeout(() => reject(new Error("PDF 폰트 로딩 시간이 초과되었습니다. 다시 시도해주세요.")), 30_000);
      }),
    ]);
    await doc.fonts.ready;
  } finally {
    if (timer) clearTimeout(timer);
  }
}
