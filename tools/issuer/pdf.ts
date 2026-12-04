/**
 * Gera um PDF 1.4 fictício e VÁLIDO (com tabela xref e offsets corretos), com uma página de
 * texto em Helvetica (fonte padrão do PDF, sem embutir arquivos de fonte). Somente ASCII no
 * conteúdo, para não depender de codificação de fonte. Não há JavaScript, formulários,
 * anexos nem ações no documento.
 */
export function buildFictitiousPdf(lines: string[]): Uint8Array {
  const esc = (s: string) => s.replace(/\\/g, "\\\\").replace(/\(/g, "\\(").replace(/\)/g, "\\)");
  if (lines.some((l) => /[^\x20-\x7e]/.test(l))) throw new Error("use somente ASCII imprimível");
  const text = lines
    .map((l, i) => `${i === 0 ? "" : "0 -22 Td "}(${esc(l)}) Tj`)
    .join("\n");
  const stream = `BT\n/F1 13 Tf\n60 780 Td\n${text}\nET\n`;
  const objects = [
    "<< /Type /Catalog /Pages 2 0 R >>",
    "<< /Type /Pages /Kids [3 0 R] /Count 1 >>",
    "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Contents 4 0 R /Resources << /Font << /F1 5 0 R >> >> >>",
    `<< /Length ${Buffer.byteLength(stream, "latin1")} >>\nstream\n${stream}endstream`,
    "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>",
    "<< /Title (Documento ficticio - AEGIS) /Producer (AEGIS tools/issuer) >>",
  ];
  let out = "%PDF-1.4\n%\xe2\xe3\xcf\xd3\n";
  const offsets: number[] = [];
  objects.forEach((body, i) => {
    offsets.push(Buffer.byteLength(out, "latin1"));
    out += `${i + 1} 0 obj\n${body}\nendobj\n`;
  });
  const xref = Buffer.byteLength(out, "latin1");
  out += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`;
  for (const o of offsets) out += `${String(o).padStart(10, "0")} 00000 n \n`;
  out += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R /Info 6 0 R >>\nstartxref\n${xref}\n%%EOF\n`;
  return new Uint8Array(Buffer.from(out, "latin1"));
}
