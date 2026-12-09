const ATOMIC = ".break-inside-avoid, .pdf-block, .exam-question, .exam-header, .writing-header";
const BODY_HEIGHT = 953;

/** Flatten layout wrappers, not questions/cards/steps, into independently placeable units. */
function collectUnits(node: HTMLElement): HTMLElement[] {
  if (node.matches(ATOMIC) || !node.querySelector(ATOMIC)) return [node];
  return Array.from(node.children).flatMap((child) => collectUnits(child as HTMLElement));
}

export function paginateWorksheet(source: HTMLElement, host: HTMLElement, title: string): HTMLElement[] {
  const copy = source.cloneNode(true) as HTMLElement;
  copy.querySelectorAll(".print-hide, .no-print, .print-section-header").forEach((node) => node.remove());
  copy.querySelectorAll("[id]").forEach((node) => node.removeAttribute("id"));
  const pages: HTMLElement[] = [];
  let body: HTMLElement;
  let sectionLabel = "";

  function newPage() {
    const page = document.createElement("div");
    page.className = "worksheet-pdf-page";
    const header = document.createElement("div");
    header.className = "worksheet-pdf-page-header";
    const name = document.createElement("span");
    name.textContent = title;
    const label = document.createElement("span");
    label.textContent = sectionLabel;
    header.append(name, label);
    body = document.createElement("div");
    body.className = "worksheet-pdf-page-body";
    const footer = document.createElement("div");
    footer.className = "worksheet-pdf-page-footer";
    page.append(header, body, footer);
    host.appendChild(page);
    pages.push(page);
  }

  function fits() {
    const last = body.lastElementChild as HTMLElement | null;
    return !last || (
      last.getBoundingClientRect().bottom - body.getBoundingClientRect().top <= BODY_HEIGHT + 0.5
      && body.scrollHeight <= BODY_HEIGHT + 1
    );
  }

  function isHeading(node: HTMLElement) {
    if (node.matches("h1,h2,h3,h4,h5,.exam-header,.writing-header")) return true;
    // Full questions/cards also carry pdf-block and contain headings.
    // Moving these as if they were orphaned titles leaves large empty gaps.
    if (node.matches(".break-inside-avoid,.exam-question,.writing-step,.vocab-row,.vocab-list-row")) return false;
    return !!node.querySelector("h1,h2,h3,h4,h5")
      || (node.textContent?.length ?? 0) < 75 && !!node.querySelector(".whitespace-nowrap.inline-flex");
  }

  function place(original: HTMLElement) {
    const node = original.cloneNode(true) as HTMLElement;
    node.classList.add("worksheet-pdf-unit");
    body.appendChild(node);
    if (fits()) return;
    const exceedsFullPage = node.getBoundingClientRect().height >
      BODY_HEIGHT - parseFloat(getComputedStyle(body).paddingTop);
    node.remove();

    // Split over-height content in the CURRENT page's remaining space first.
    // Moving a long passage wholesale used to strand its title on page one.
    if (!exceedsFullPage && body.children.length) {
      // Don't leave a section/category heading at the foot of the previous page.
      const last = body.lastElementChild as HTMLElement;
      const heading = isHeading(last) ? last : null;
      heading?.remove();
      newPage();
      if (heading) body.appendChild(heading);
      body.appendChild(node);
      if (fits()) return;
      node.remove();
    }

    // A single unusually long block may exceed A4. Split at child boundaries
    // (choices/paragraphs/steps), and only then at whole words for long prose.
    const inlineContent = original.matches("p,span,h1,h2,h3,h4,h5") ||
      Array.from(original.childNodes).some((child) => child.nodeType === Node.TEXT_NODE && child.textContent?.trim());
    if (!inlineContent && original.children.length) {
      for (const child of Array.from(original.children)) place(child as HTMLElement);
      return;
    }

    const text = original.textContent ?? "";
    const ends = Array.from(text.matchAll(/\S+\s*/g), (match) => match.index + match[0].length);
    if (!ends.length) throw new Error("PDF에 배치할 수 없는 출력 블록입니다.");
    // Keep inline color/role marks when splitting long prose, not just its text.
    const walker = document.createTreeWalker(original, NodeFilter.SHOW_TEXT);
    const textNodes: Text[] = [];
    while (walker.nextNode()) textNodes.push(walker.currentNode as Text);
    function boundary(offset: number): [Text, number] {
      for (const textNode of textNodes) {
        if (offset <= textNode.length) return [textNode, offset];
        offset -= textNode.length;
      }
      const last = textNodes[textNodes.length - 1];
      return [last, last.length];
    }
    function fill(part: HTMLElement, start: number, end: number) {
      const range = document.createRange();
      range.setStart(...boundary(start));
      range.setEnd(...boundary(end));
      part.replaceChildren(range.cloneContents());
    }
    let start = 0;
    while (start < ends.length) {
      const part = original.cloneNode(false) as HTMLElement;
      part.classList.add("worksheet-pdf-unit");
      body.appendChild(part);
      let low = 1;
      let high = ends.length - start;
      let count = 0;
      while (low <= high) {
        const middle = Math.floor((low + high) / 2);
        fill(part, start === 0 ? 0 : ends[start - 1], ends[start + middle - 1]);
        if (fits()) { count = middle; low = middle + 1; }
        else high = middle - 1;
      }
      if (!count) {
        part.remove();
        if (body.children.length) { newPage(); continue; }
        throw new Error("PDF 글자 크기 또는 출력 블록이 페이지보다 큽니다.");
      }
      fill(part, start === 0 ? 0 : ends[start - 1], ends[start + count - 1]);
      start += count;
      if (start < ends.length) newPage();
    }
  }

  for (const section of Array.from(copy.querySelectorAll<HTMLElement>(".print-section"))) {
    sectionLabel = source.id === "print-answers" ? "정답 및 해설"
      : section.querySelector(".exam-header") ? "실전 평가"
      : section.querySelector(".writing-header") ? "쓰기 연습"
      : section.querySelector("h4")?.textContent ?? "원문 지문";
    newPage();
    for (const child of Array.from(section.children)) {
      for (const unit of collectUnits(child as HTMLElement)) place(unit);
    }
  }
  // Empty data/sections should never create blank PDF pages.
  return pages.filter((page) => {
    const empty = !page.querySelector(".worksheet-pdf-page-body")?.children.length;
    if (empty) page.remove();
    return !empty;
  });
}
