/**
 * Minimal multi-page text PDF builder (no external deps).
 * Good enough for signed agreement packets.
 */

function escapePdfText(input: string): string {
  return input
    .replace(/\\/g, "\\\\")
    .replace(/\(/g, "\\(")
    .replace(/\)/g, "\\)")
    .replace(/[^\x20-\x7E]/g, (ch) => {
      const code = ch.charCodeAt(0);
      if (code === 0xa0) return " ";
      return "?";
    });
}

function wrapLine(line: string, maxChars: number): string[] {
  const words = line.split(/\s+/).filter(Boolean);
  if (words.length === 0) return [""];
  const out: string[] = [];
  let cur = "";
  for (const word of words) {
    const next = cur ? `${cur} ${word}` : word;
    if (next.length <= maxChars) {
      cur = next;
      continue;
    }
    if (cur) out.push(cur);
    if (word.length <= maxChars) {
      cur = word;
    } else {
      for (let i = 0; i < word.length; i += maxChars) {
        out.push(word.slice(i, i + maxChars));
      }
      cur = "";
    }
  }
  if (cur) out.push(cur);
  return out;
}

function buildPageContent(lines: string[]): string {
  const parts = ["BT", "/F1 10 Tf", "14 TL", "50 760 Td"];
  for (let i = 0; i < lines.length; i++) {
    if (i > 0) parts.push("T*");
    parts.push(`(${escapePdfText(lines[i] ?? "")}) Tj`);
  }
  parts.push("ET");
  return parts.join("\n");
}

/** Build a simple PDF from plain text (hard line breaks preserved, long lines wrapped). */
export function buildSimpleTextPdf(text: string): Uint8Array {
  const maxChars = 90;
  const maxLinesPerPage = 48;
  const rawLines = text.replace(/\r\n/g, "\n").split("\n");
  const wrapped: string[] = [];
  for (const line of rawLines) {
    wrapped.push(...wrapLine(line, maxChars));
  }
  if (wrapped.length === 0) wrapped.push("");

  const pages: string[][] = [];
  for (let i = 0; i < wrapped.length; i += maxLinesPerPage) {
    pages.push(wrapped.slice(i, i + maxLinesPerPage));
  }

  const objects: string[] = [];
  const add = (body: string) => {
    objects.push(body);
    return objects.length;
  };

  const fontId = add("<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>");
  const contentIds: number[] = [];
  const pageIds: number[] = [];

  for (const pageLines of pages) {
    const stream = buildPageContent(pageLines);
    const contentId = add(
      `<< /Length ${Buffer.byteLength(stream, "utf8")} >>\nstream\n${stream}\nendstream`,
    );
    contentIds.push(contentId);
  }

  const pagesKids: string[] = [];
  for (let i = 0; i < pages.length; i++) {
    const pageId = add(
      `<< /Type /Page /Parent 0 0 R /MediaBox [0 0 612 792] /Contents ${contentIds[i]} 0 R /Resources << /Font << /F1 ${fontId} 0 R >> >> >>`,
    );
    pageIds.push(pageId);
    pagesKids.push(`${pageId} 0 R`);
  }

  const pagesId = add(`<< /Type /Pages /Kids [${pagesKids.join(" ")}] /Count ${pageIds.length} >>`);
  // Patch parent refs in page objects.
  for (let i = 0; i < pageIds.length; i++) {
    const idx = pageIds[i]! - 1;
    objects[idx] = objects[idx]!.replace("/Parent 0 0 R", `/Parent ${pagesId} 0 R`);
  }

  const catalogId = add(`<< /Type /Catalog /Pages ${pagesId} 0 R >>`);

  let pdf = "%PDF-1.4\n";
  const offsets: number[] = [0];
  for (let i = 0; i < objects.length; i++) {
    offsets.push(Buffer.byteLength(pdf, "utf8"));
    pdf += `${i + 1} 0 obj\n${objects[i]}\nendobj\n`;
  }
  const xrefStart = Buffer.byteLength(pdf, "utf8");
  pdf += `xref\n0 ${objects.length + 1}\n`;
  pdf += "0000000000 65535 f \n";
  for (let i = 1; i <= objects.length; i++) {
    pdf += `${String(offsets[i]).padStart(10, "0")} 00000 n \n`;
  }
  pdf += `trailer\n<< /Size ${objects.length + 1} /Root ${catalogId} 0 R >>\n`;
  pdf += `startxref\n${xrefStart}\n%%EOF`;

  return new Uint8Array(Buffer.from(pdf, "utf8"));
}
