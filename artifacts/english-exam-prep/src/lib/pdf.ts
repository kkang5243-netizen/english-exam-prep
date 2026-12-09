import { ensurePdfFonts } from "./pdf-fonts";

type JsPdfModule = typeof import("jspdf");
type Html2CanvasModule = typeof import("html2canvas-pro");

export async function renderElementToPdf(
  element: HTMLElement,
  filename: string,
  modules: { jsPDF: JsPdfModule["default"]; html2canvas: Html2CanvasModule["default"] },
  options: { pageBreakSelector?: string } = {},
) {
  const hadPdfFontClass = element.classList.contains("pdf-font-export");
  element.classList.add("pdf-font-export");
  const prevStyles = {
    display: element.style.display,
    position: element.style.position,
    left: element.style.left,
    top: element.style.top,
    width: element.style.width,
    background: element.style.background,
    zIndex: element.style.zIndex,
  };

  element.style.display = "block";
  element.style.position = "fixed";
  element.style.left = "-10000px";
  element.style.top = "0";
  element.style.width = "794px"; // A4 width at 96dpi
  element.style.background = "#ffffff";
  element.style.zIndex = "-9999";

  try {
    await ensurePdfFonts();
    // Capture the element to a canvas
    const canvas = await modules.html2canvas(element, {
      scale: 2,
      useCORS: true,
      logging: false,
      backgroundColor: "#ffffff",
      windowWidth: 794,
      onclone: (clonedDocument) => ensurePdfFonts(clonedDocument),
    });

    // Collect y-ranges (in canvas pixels) of elements we should not cut through
    const elementTop = element.getBoundingClientRect().top;
    const scale = canvas.height / element.getBoundingClientRect().height;

    const avoidNodes = Array.from(
      element.querySelectorAll<HTMLElement>(".break-inside-avoid, .pdf-block"),
    );
    // Small padding so page cuts never shave the top/bottom pixels of a text line
    const cutPaddingPx = 6 * scale;
    const avoidRanges = avoidNodes
      .map((node) => {
        const rect = node.getBoundingClientRect();
        return {
          top: Math.max(0, (rect.top - elementTop) * scale - cutPaddingPx),
          bottom: Math.max(0, (rect.bottom - elementTop) * scale + cutPaddingPx),
        };
      })
      .filter((r) => r.bottom > r.top)
      .sort((a, b) => a.top - b.top);
    // Protect individual wrapped text lines, including passages longer than A4.
    for (const node of element.querySelectorAll<HTMLElement>(".pdf-lines")) {
      const range = document.createRange();
      range.selectNodeContents(node);
      for (const rect of Array.from(range.getClientRects())) {
        if (rect.height > 0) {
          avoidRanges.push({
            top: Math.max(0, (rect.top - elementTop) * scale - cutPaddingPx),
            bottom: (rect.bottom - elementTop) * scale + cutPaddingPx,
          });
        }
      }
    }
    avoidRanges.sort((a, b) => a.top - b.top);
    const forcedBreaks = options.pageBreakSelector
      ? Array.from(element.querySelectorAll<HTMLElement>(options.pageBreakSelector))
          .map((node) => Math.floor((node.getBoundingClientRect().top - elementTop) * scale))
          .filter((top) => top > 0)
          .sort((a, b) => a - b)
      : [];

    // A4 in mm
    const pdfWidth = 210;
    const pdfHeight = 297;
    const marginX = 10;
    const marginY = 12;
    const contentWidth = pdfWidth - marginX * 2;
    const contentHeight = pdfHeight - marginY * 2;

    const imgWidthPx = canvas.width;
    const imgHeightPx = canvas.height;
    const pxPerMm = imgWidthPx / contentWidth;
    const fullPageHeightPx = Math.floor(contentHeight * pxPerMm);

    const pdf = new modules.jsPDF({ unit: "mm", format: "a4", orientation: "portrait", compress: true });

    let currentY = 0;
    let pageIndex = 0;

    while (currentY < imgHeightPx) {
      let endY = Math.min(currentY + fullPageHeightPx, imgHeightPx);
      const forcedEnd = forcedBreaks.find((top) => top > currentY && top < endY);
      if (forcedEnd !== undefined) endY = forcedEnd;
      const defaultEndY = endY;

      // Repeatedly shift the break upward until it no longer cuts through any
      // avoid-block (moving it up can land inside another, earlier block).
      if (endY < imgHeightPx && forcedEnd === undefined) {
        let moved = true;
        while (moved) {
          moved = false;
          for (const range of avoidRanges) {
            if (range.top >= endY) break; // sorted; rest start below the cut
            if (range.top > currentY && range.bottom > endY) {
              // Block starts on this page but ends past the cut → push whole block to next page
              endY = Math.floor(range.top);
              moved = true;
              break;
            }
          }
        }
      }

      // Safety: guarantee progress (e.g. if a single element is taller than one page)
      const minProgressPx = options.pageBreakSelector ? 1 : Math.floor(fullPageHeightPx * 0.25);
      if (endY - currentY < minProgressPx) {
        endY = defaultEndY;
      }

      const sliceHeightPx = endY - currentY;

      const pageCanvas = document.createElement("canvas");
      pageCanvas.width = imgWidthPx;
      pageCanvas.height = sliceHeightPx;
      const ctx = pageCanvas.getContext("2d");
      if (!ctx) throw new Error("Canvas context unavailable");

      ctx.fillStyle = "#ffffff";
      ctx.fillRect(0, 0, pageCanvas.width, pageCanvas.height);
      ctx.drawImage(
        canvas,
        0,
        currentY,
        imgWidthPx,
        sliceHeightPx,
        0,
        0,
        imgWidthPx,
        sliceHeightPx,
      );

      const imgData = pageCanvas.toDataURL("image/png");
      const sliceHeightMm = sliceHeightPx / pxPerMm;

      if (pageIndex > 0) pdf.addPage();
      pdf.addImage(imgData, "PNG", marginX, marginY, contentWidth, sliceHeightMm, undefined, "FAST");

      currentY = endY;
      pageIndex += 1;
    }

    pdf.save(filename);
  } finally {
    if (!hadPdfFontClass) element.classList.remove("pdf-font-export");
    element.style.display = prevStyles.display || "none";
    element.style.position = prevStyles.position;
    element.style.left = prevStyles.left;
    element.style.top = prevStyles.top;
    element.style.width = prevStyles.width;
    element.style.background = prevStyles.background;
    element.style.zIndex = prevStyles.zIndex;
  }
}
