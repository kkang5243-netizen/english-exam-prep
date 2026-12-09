import worksheetStyles from "./worksheet-pdf.css?inline";
import { paginateWorksheet } from "./worksheet-pdf-pages";
import { ensurePdfFonts } from "./pdf-fonts";
import { jsPDF, html2canvas } from "./pdf-runtime";

/** Lay out actual A4 pages before capture; never cut a long screenshot into slices. */
export async function downloadWorksheetPdf(source: HTMLElement, filename: string) {
  const host = document.createElement("div");
  host.className = "worksheet-pdf-export";
  Object.assign(host.style, { position: "absolute", left: "-10000px", top: "0", width: "794px" });
  // Keep the complete export stylesheet with the DOM cloned for capture.
  // A stale global CSS file must never turn an A4 page into an auto-height div.
  const style = document.createElement("style");
  style.textContent = worksheetStyles;
  host.appendChild(style);
  document.body.appendChild(host);

  try {
    await ensurePdfFonts();
    const title = filename.replace(/_(학습지|정답지)\.pdf$/i, "");
    const pages = paginateWorksheet(source, host, title);
    if (!pages.length) throw new Error("PDF에 저장할 학습 자료가 없습니다.");
    const pdf = new jsPDF({ unit: "mm", format: "a4", orientation: "portrait", compress: true });
    pdf.setProperties({ title, subject: "영어 학습 자료", creator: "영어 워크시트" });

    for (let index = 0; index < pages.length; index++) {
      const page = pages[index];
      const pageRect = page.getBoundingClientRect();
      if (Math.abs(pageRect.width - 794) > 0.5 || Math.abs(pageRect.height - 1123) > 0.5) {
        throw new Error("PDF 출력 구성이 적용되지 않았습니다. 새로고침 후 다시 저장해주세요.");
      }
      // Fail visibly rather than silently download clipped content.
      const body = page.querySelector<HTMLElement>(".worksheet-pdf-page-body")!;
      if (body.scrollHeight > body.clientHeight + 2 || body.scrollWidth > body.clientWidth + 2) {
        throw new Error("PDF 페이지에 맞지 않는 내용이 있습니다.");
      }
      page.querySelector(".worksheet-pdf-page-footer")!.textContent = `${title}  ·  ${index + 1} / ${pages.length}`;
      const canvas = await html2canvas(page, {
        // 288dpi text; one A4 canvas at a time stays below iOS canvas-area limits.
        scale: 3,
        width: 794,
        height: 1123,
        useCORS: true,
        logging: false,
        backgroundColor: "#ffffff",
        windowWidth: 1024,
        onclone: (clonedDocument) => ensurePdfFonts(clonedDocument),
      });
      // Never stretch a short content screenshot to fill a complete A4 page.
      if (canvas.width !== 2382 || canvas.height !== 3369) {
        canvas.width = 0;
        canvas.height = 0;
        throw new Error("PDF 페이지 비율이 올바르지 않습니다. 다시 저장해주세요.");
      }
      if (index > 0) pdf.addPage();
      pdf.addImage(canvas.toDataURL("image/png"), "PNG", 0, 0, 210, 297, undefined, "FAST");
      // Release each canvas instead of retaining one huge image for the document.
      canvas.width = 0;
      canvas.height = 0;
      await new Promise<void>((resolve) => requestAnimationFrame(() => resolve()));
    }
    pdf.save(filename);
  } finally {
    host.remove();
  }
}
