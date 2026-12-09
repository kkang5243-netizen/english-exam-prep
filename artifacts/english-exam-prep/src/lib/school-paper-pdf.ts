import { ensurePdfFonts } from "./pdf-fonts";
import { jsPDF, html2canvas } from "./pdf-runtime";

/** Each capture clones the document into a fresh frame; its font can still be
 *  settling on the first check, so retry briefly before reporting failure. */
async function ensureFontsSettled(doc: Document) {
  for (let attempt = 0; ; attempt++) {
    try {
      return await ensurePdfFonts(doc);
    } catch (err) {
      if (attempt >= 4) throw err;
      await new Promise((resolve) => setTimeout(resolve, 250));
    }
  }
}

/** Capture each already-laid-out A4 sheet (.sp-page, 794×1123) as one PDF page. */
export async function downloadSchoolPaperPdf(root: HTMLElement, filename: string) {
  const sheets = Array.from(root.querySelectorAll<HTMLElement>(".sp-page"));
  if (!sheets.length) throw new Error("시험지 배치가 아직 끝나지 않았습니다. 잠시 후 다시 시도해주세요.");

  const host = document.createElement("div");
  Object.assign(host.style, { position: "fixed", left: "-12000px", top: "0", width: "794px", zIndex: "-1" });
  document.body.appendChild(host);
  try {
    await ensureFontsSettled(document);
    const pdf = new jsPDF({ unit: "mm", format: "a4", orientation: "portrait", compress: true });
    pdf.setProperties({ title: filename.replace(/\.pdf$/i, ""), subject: "영어 시험지", creator: "영어 워크시트" });

    for (let i = 0; i < sheets.length; i++) {
      // Clone at real size: the preview copy may be scaled down for the screen.
      const page = sheets[i].cloneNode(true) as HTMLElement;
      page.style.transform = "none";
      host.replaceChildren(page);
      const canvas = await html2canvas(page, {
        scale: 3,
        width: 794,
        height: 1123,
        useCORS: true,
        logging: false,
        backgroundColor: "#ffffff",
        windowWidth: 1024,
        onclone: (doc) => ensureFontsSettled(doc),
      });
      if (i > 0) pdf.addPage();
      pdf.addImage(canvas.toDataURL("image/png"), "PNG", 0, 0, 210, 297, undefined, "FAST");
      canvas.width = 0;
      canvas.height = 0;
      await new Promise<void>((resolve) => requestAnimationFrame(() => resolve()));
    }
    pdf.save(filename);
  } finally {
    host.remove();
  }
}
