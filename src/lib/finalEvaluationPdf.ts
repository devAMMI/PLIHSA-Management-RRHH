import jsPDF from 'jspdf';

const BLUE: [number, number, number] = [36, 85, 126];
const GRAY: [number, number, number] = [217, 217, 217];
const BORDER: [number, number, number] = [100, 116, 139];
const DARK: [number, number, number] = [15, 23, 42];

const PAGE_W = 215.9;
const PAGE_H = 279.4;
const M = 10;
const CW = PAGE_W - M * 2;
const LINE = 3.9;
const PAD = 1.8;

export interface FinalEvaluationPdfData {
  employeeType: 'administrativo' | 'operativo';
  employeeName: string;
  position: string;
  department: string;
  subDepartment: string;
  hireDate: string;
  tenure: { years: number; months: number };
  manager: string;
  evaluationDate: string;
}

function fmtDate(iso: string): string {
  if (!iso) return '';
  const parts = iso.split('-');
  return parts.length === 3 ? `${parts[2]}/${parts[1]}/${parts[0]}` : iso;
}

function wrap(doc: jsPDF, text: string, width: number, fontSize: number): string[] {
  doc.setFontSize(fontSize);
  const clean = (text || '').trim();
  if (!clean) return [];
  return doc.splitTextToSize(clean, width - PAD * 2) as string[];
}

function heightOf(lines: number, minH: number, fontSize: number): number {
  return Math.max(minH, lines * (LINE * fontSize / 8) + PAD * 2);
}

interface CellStyle {
  bg?: [number, number, number] | null;
  color?: [number, number, number];
  bold?: boolean;
  fontSize?: number;
  align?: 'left' | 'center';
  minH?: number;
  explicitH?: number;
}

function cellLines(doc: jsPDF, x: number, y: number, w: number, lines: string[], style: CellStyle): number {
  const fontSize = style.fontSize ?? 8;
  const h = Math.max(style.explicitH ?? 0, heightOf(lines.length, style.minH ?? 7, fontSize));
  if (style.bg) {
    doc.setFillColor(...style.bg);
    doc.rect(x, y, w, h, 'F');
  }
  doc.setDrawColor(...BORDER);
  doc.setLineWidth(0.25);
  doc.rect(x, y, w, h, 'S');
  doc.setTextColor(...(style.color ?? DARK));
  doc.setFont('helvetica', style.bold ? 'bold' : 'normal');
  doc.setFontSize(fontSize);
  const lineHeight = LINE * fontSize / 8;
  let textY = y + (h - lines.length * lineHeight) / 2 + fontSize * 0.32;
  lines.forEach((line) => {
    if (style.align === 'center') doc.text(line, x + w / 2, textY, { align: 'center' });
    else doc.text(line, x + PAD, textY);
    textY += lineHeight;
  });
  return h;
}

function cell(doc: jsPDF, x: number, y: number, w: number, text: string, style: CellStyle = {}): number {
  return cellLines(doc, x, y, w, wrap(doc, text, w, style.fontSize ?? 8), style);
}

async function loadLogo(): Promise<{ dataUrl: string; ratio: number } | null> {
  try {
    const response = await fetch('/Logo_PLIHSA_BLUE.png');
    if (!response.ok) return null;
    const blob = await response.blob();
    const dataUrl = await new Promise<string>((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(reader.result as string);
      reader.onerror = reject;
      reader.readAsDataURL(blob);
    });
    const ratio = await new Promise<number>((resolve) => {
      const image = new Image();
      image.onload = () => resolve(image.naturalWidth / image.naturalHeight || 3);
      image.onerror = () => resolve(3);
      image.src = dataUrl;
    });
    return { dataUrl, ratio };
  } catch {
    return null;
  }
}

function drawHeader(doc: jsPDF, data: FinalEvaluationPdfData, logo: { dataUrl: string; ratio: number } | null): number {
  const logoW = 30;
  const titleW = 128;
  const metaW = CW - logoW - titleW;
  const metaRows = [
    { text: 'Código: PL-RH-P-002-F02', height: 8 },
    { text: 'Versión: 01', height: 8 },
    { text: 'Fecha de Revisión: 09/07/2025', height: 12 },
  ];
  const headerH = metaRows.reduce((total, row) => total + row.height, 0);

  let x = M;
  doc.setDrawColor(...BORDER);
  doc.setLineWidth(0.25);
  doc.rect(x, M, logoW, headerH, 'S');
  if (logo) {
    const drawW = Math.min(logoW - 6, (headerH - 6) * logo.ratio);
    const drawH = drawW / logo.ratio;
    doc.addImage(logo.dataUrl, 'PNG', x + (logoW - drawW) / 2, M + (headerH - drawH) / 2, drawW, drawH);
  } else {
    doc.setTextColor(...BLUE);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(13);
    doc.text('PLIHSA', x + logoW / 2, M + headerH / 2 + 1.5, { align: 'center' });
  }

  x += logoW;
  doc.rect(x, M, titleW, headerH, 'S');
  const title = data.employeeType === 'administrativo' ? 'Evaluación del Desempeño Administrativo' : 'Evaluación del Desempeño Operativo';
  const titleLines = wrap(doc, title, titleW, 12);
  doc.setTextColor(...DARK);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(12);
  let titleY = M + (headerH - titleLines.length * 5.2) / 2 + 4;
  titleLines.forEach((line) => {
    doc.text(line, x + titleW / 2, titleY, { align: 'center' });
    titleY += 5.2;
  });

  x += titleW;
  let metaY = M;
  metaRows.forEach((row) => {
    cell(doc, x, metaY, metaW, row.text, { fontSize: 6.5, minH: row.height, explicitH: row.height });
    metaY += row.height;
  });
  return M + headerH;
}

function drawInfoSection(doc: jsPDF, data: FinalEvaluationPdfData, y: number): number {
  const labelW = 58;
  const halfW = (CW - labelW * 2) / 2;
  let cursor = y;

  const rowFull = (label: string, value: string) => {
    const h = Math.max(
      8,
      heightOf(wrap(doc, label, labelW, 7.5).length, 8, 7.5),
      heightOf(wrap(doc, value, CW - labelW, 8.5).length, 8, 8.5),
    );
    cell(doc, M, cursor, labelW, label, { bg: BLUE, color: [255, 255, 255], bold: true, fontSize: 7.5, minH: h, explicitH: h });
    cell(doc, M + labelW, cursor, CW - labelW, value, { bg: GRAY, fontSize: 8.5, minH: h, explicitH: h });
    cursor += h;
  };

  const rowPair = (labelA: string, valueA: string, labelB: string, valueB: string) => {
    const cells = [
      { text: labelA, width: labelW, label: true },
      { text: valueA, width: halfW, label: false },
      { text: labelB, width: labelW, label: true },
      { text: valueB, width: halfW, label: false },
    ];
    const rowH = Math.max(
      8,
      ...cells.map((item) => heightOf(wrap(doc, item.text, item.width, item.label ? 7.5 : 8.5).length, 8, item.label ? 7.5 : 8.5)),
    );
    let x = M;
    cells.forEach((item) => {
      cell(doc, x, cursor, item.width, item.text, {
        bg: item.label ? BLUE : GRAY,
        color: item.label ? [255, 255, 255] : DARK,
        bold: item.label,
        fontSize: item.label ? 7.5 : 8.5,
        minH: rowH,
        explicitH: rowH,
      });
      x += item.width;
    });
    cursor += rowH;
  };

  rowFull('Nombre del Colaborador:', data.employeeName);
  rowFull('Posición del Colaborador:', data.position);
  rowPair('Departamento:', data.department, 'Sub-departamento:', data.subDepartment);

  const tenureRowH = Math.max(14, heightOf(wrap(doc, 'Fecha de Antigüedad (Día | Mes | Año)', labelW, 7.5).length, 14, 7.5));
  cell(doc, M, cursor, labelW, 'Fecha de Antigüedad (Día | Mes | Año)', { bg: BLUE, color: [255, 255, 255], bold: true, fontSize: 7.5, minH: tenureRowH, explicitH: tenureRowH });
  cell(doc, M + labelW, cursor, halfW, fmtDate(data.hireDate), { bg: GRAY, fontSize: 8.5, minH: tenureRowH, explicitH: tenureRowH });
  const tenureX = M + labelW + halfW;
  const tenureValueW = 26;
  const tenureLabelW = CW - labelW - halfW - tenureValueW;
  cell(doc, tenureX, cursor, tenureLabelW, 'Tiempo en la posición actual:', { bg: BLUE, color: [255, 255, 255], bold: true, fontSize: 7.5, minH: tenureRowH, explicitH: tenureRowH });
  const tenureHalfW = tenureValueW / 2;
  cell(doc, tenureX + tenureLabelW, cursor, tenureHalfW, `Año  ${data.tenure.years}`, { bg: GRAY, fontSize: 8, align: 'center', minH: tenureRowH, explicitH: tenureRowH });
  cell(doc, tenureX + tenureLabelW + tenureHalfW, cursor, tenureHalfW, `Meses  ${data.tenure.months}`, { bg: GRAY, fontSize: 8, align: 'center', minH: tenureRowH, explicitH: tenureRowH });
  cursor += tenureRowH;

  rowPair('Jefe Inmediato:', data.manager, 'Fecha de Evaluación (Día | Mes | Año):', fmtDate(data.evaluationDate));
  return cursor;
}

function drawRatingScale(doc: jsPDF, y: number): number {
  const titleH = 7;
  const fontSize = 7.5;
  const lineH = 3.6;
  const paragraphGap = 1;
  const textX = M + 4;
  const textW = CW - 8;
  const paragraphs = [
    'Excede Expectativas (10): Consistentemente desempeña y cumple los requerimientos más allá de los estándares, entregando resultados de alta calidad y excelencia.',
    'Cumple Expectativas (8-9): Consistentemente desempeña y cumple los requerimientos, entregando calidad en los resultados.',
    'Desempeño a Mejorar (6-7): No es consistente en el desempeño y cumplimiento de los requerimientos o entrega de resultados, pero demuestra deseo de mejorar su desempeño para cumplir los requerimientos y entregar resultados de calidad.',
    'Debajo de Expectativas (1-5): Falla consistentemente en el desempeño y cumplimiento de los requerimientos y no entrega resultados de calidad.',
  ];

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(fontSize);
  const paragraphLines = paragraphs.map((paragraph) => doc.splitTextToSize(paragraph, textW) as string[]);
  const textH = paragraphLines.reduce((total, lines) => total + lines.length * lineH + paragraphGap, 0);
  const contentH = textH + 6;
  const totalH = titleH + contentH;

  doc.setFillColor(255, 255, 255);
  doc.rect(M, y, CW, totalH, 'F');
  cell(doc, M, y, CW, 'Escala de Calificación- Para el Proceso de Evaluación del desempeño', { bg: BLUE, color: [255, 255, 255], bold: true, fontSize: 8, minH: titleH, explicitH: titleH });
  doc.setFillColor(255, 255, 255);
  doc.rect(M, y + titleH, CW, contentH, 'FD');

  doc.setTextColor(...DARK);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(fontSize);
  let textY = y + titleH + 4;
  paragraphLines.forEach((lines) => {
    lines.forEach((line) => {
      doc.text(line, textX, textY);
      textY += lineH;
    });
    textY += paragraphGap;
  });

  doc.setDrawColor(...BORDER);
  doc.setLineWidth(0.35);
  doc.rect(M, y, CW, totalH, 'S');
  return y + totalH;
}

export async function generateFinalEvaluationPdf(data: FinalEvaluationPdfData): Promise<Blob> {
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'letter' });
  const logo = await loadLogo();
  doc.setPage(1);
  let y = drawHeader(doc, data, logo);
  y = drawInfoSection(doc, data, y);
  drawRatingScale(doc, y);
  return doc.output('blob');
}
