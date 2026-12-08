import jsPDF from 'jspdf';

const BLUE: [number, number, number] = [36, 85, 126];
const GRAY: [number, number, number] = [217, 217, 217];
const BORDER: [number, number, number] = [100, 116, 139];
const DARK: [number, number, number] = [15, 23, 42];
const PDF_FONT = 'DejaVuSans';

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
  goals: { number: number; description: string; result: string; score: string; managerComments: string; employeeComments: string }[];
  competencies: { number: number; description: string; score: string }[];
  definedCompetencies?: Record<number, string>;
  competencyManagerComments: string;
  competencyEmployeeComments: string;
  employeeSummary: string;
  managerSummary: string;
  developmentPlans: { number: number; need: string; action: string; period: string; followup: string }[];
  signatures: { manager: string; managerDate: string; employee: string; employeeDate: string; hr: string; hrDate: string };
}

function fmtDate(iso: string): string {
  if (!iso) return '';
  const parts = iso.split('-');
  return parts.length === 3 ? `${parts[2]}/${parts[1]}/${parts[0]}` : iso;
}

function wrap(doc: jsPDF, text: string, width: number, fontSize: number): string[] {
  doc.setFontSize(fontSize);
  const normalized = (text || '').replace(/\u00a0/g, ' ').replace(/\r\n?/g, '\n');
  if (!normalized.trim()) return [];
  return normalized.split('\n').flatMap((paragraph) => {
    const clean = paragraph.trim();
    return clean ? doc.splitTextToSize(clean, Math.max(width - PAD * 2, 1)) as string[] : [''];
  });
}

// Bold text is wider than normal; measure with the same style it will be drawn
// with so boxes fit their content.
function wrapBold(doc: jsPDF, text: string, width: number, fontSize: number): string[] {
  doc.setFont(PDF_FONT, 'bold');
  const lines = wrap(doc, text, width, fontSize);
  doc.setFont(PDF_FONT, 'normal');
  return lines;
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
  doc.setFont(PDF_FONT, style.bold ? 'bold' : 'normal');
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

async function loadPdfFonts(doc: jsPDF): Promise<void> {
  const fonts = [
    { url: '/fonts/DejaVuSans.ttf', file: 'DejaVuSans.ttf', style: 'normal' as const },
    { url: '/fonts/DejaVuSans-Bold.ttf', file: 'DejaVuSans-Bold.ttf', style: 'bold' as const },
  ];

  await Promise.all(fonts.map(async ({ url, file, style }) => {
    const response = await fetch(url);
    if (!response.ok) throw new Error(`No se pudo cargar la fuente del PDF: ${file}`);
    const bytes = new Uint8Array(await response.arrayBuffer());
    let binary = '';
    const chunkSize = 0x8000;
    for (let index = 0; index < bytes.length; index += chunkSize) {
      binary += String.fromCharCode(...bytes.subarray(index, index + chunkSize));
    }
    doc.addFileToVFS(file, btoa(binary));
    doc.addFont(file, PDF_FONT, style);
  }));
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
    // Re-draw through a canvas so jsPDF always receives a valid PNG, whatever
    // format the server actually served (a mislabeled file breaks addImage).
    const image = await new Promise<HTMLImageElement>((resolve, reject) => {
      const element = new Image();
      element.onload = () => resolve(element);
      element.onerror = reject;
      element.src = dataUrl;
    });
    const canvas = document.createElement('canvas');
    canvas.width = image.naturalWidth;
    canvas.height = image.naturalHeight;
    canvas.getContext('2d')?.drawImage(image, 0, 0);
    return { dataUrl: canvas.toDataURL('image/png'), ratio: image.naturalWidth / image.naturalHeight || 3 };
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
    doc.setFont(PDF_FONT, 'bold');
    doc.setFontSize(13);
    doc.text('PLIHSA', x + logoW / 2, M + headerH / 2 + 1.5, { align: 'center' });
  }

  x += logoW;
  doc.rect(x, M, titleW, headerH, 'S');
  const title = data.employeeType === 'administrativo' ? 'Evaluación del Desempeño Administrativo' : 'Evaluación del Desempeño Operativo';
  const titleLines = wrap(doc, title, titleW, 12);
  doc.setTextColor(...DARK);
  doc.setFont(PDF_FONT, 'normal');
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

  doc.setFont(PDF_FONT, 'normal');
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
  doc.setFont(PDF_FONT, 'normal');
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

function criterionLabel(score: string): string {
  const value = Number(score);
  if (!value) return 'Seleccione una calificación para mostrar el criterio.';
  if (value === 10) return 'Excede Expectativas';
  if (value >= 8) return 'Cumple Expectativas';
  if (value >= 6) return 'Desempeño a Mejorar';
  return 'Debajo de Expectativas';
}

interface FlowSubCell {
  lines: string[];
  h: number;
  style: CellStyle;
}

interface FlowColumn {
  x: number;
  w: number;
  subs: FlowSubCell[];
}

function drawSubSegment(doc: jsPDF, x: number, y: number, w: number, sub: FlowSubCell, subTop: number, clipTop: number, clipBot: number): void {
  const fontSize = sub.style.fontSize ?? 8;
  const lineH = LINE * fontSize / 8;
  if (sub.style.bg) {
    doc.setFillColor(...sub.style.bg);
    doc.rect(x, y, w, clipBot - clipTop, 'F');
  }
  doc.setDrawColor(...BORDER);
  doc.setLineWidth(0.25);
  doc.rect(x, y, w, clipBot - clipTop, 'S');
  doc.setTextColor(...(sub.style.color ?? DARK));
  doc.setFont(PDF_FONT, sub.style.bold ? 'bold' : 'normal');
  doc.setFontSize(fontSize);
  const textTop = subTop + (sub.h - sub.lines.length * lineH) / 2;
  sub.lines.forEach((line, index) => {
    const center = textTop + (index + 0.5) * lineH;
    if (center >= clipTop && center < clipBot) {
      const baseline = y + (center - clipTop) + fontSize * 0.32 - lineH / 2;
      if (sub.style.align === 'center') doc.text(line, x + w / 2, baseline, { align: 'center' });
      else doc.text(line, x + PAD, baseline);
    }
  });
}

// Continuous flow: splits the block at the bottom margin so every page fills
// up completely before the content continues on the next one.
function flowBlock(doc: jsPDF, y: number, columns: FlowColumn[], blockH: number): number {
  const bottom = PAGE_H - M;
  let segY = y;
  let offset = 0;
  let remaining = blockH;
  while (remaining > 0) {
    const avail = bottom - segY;
    if (avail < 4) {
      doc.addPage();
      doc.setPage(doc.getNumberOfPages());
      segY = M;
      continue;
    }
    const segH = Math.min(avail, remaining);
    columns.forEach((col) => {
      let subTop = 0;
      col.subs.forEach((sub) => {
        const top = Math.max(subTop, offset);
        const bot = Math.min(subTop + sub.h, offset + segH);
        if (bot > top + 0.01) drawSubSegment(doc, col.x, segY + top - offset, col.w, sub, subTop, top, bot);
        subTop += sub.h;
      });
    });
    remaining -= segH;
    if (remaining > 0) {
      offset += segH;
      doc.addPage();
      doc.setPage(doc.getNumberOfPages());
      segY = M;
    } else {
      segY += segH;
    }
  }
  return segY;
}

function sectionTitle(doc: jsPDF, y: number, text: string): number {
  let cursor = y;
  if (cursor + 8 > PAGE_H - M) {
    doc.addPage();
    doc.setPage(doc.getNumberOfPages());
    cursor = M;
  }
  const lines = wrapBold(doc, text, CW, 8.5);
  const h = Math.max(7, heightOf(lines.length, 7, 8.5));
  return cursor + cellLines(doc, M, cursor, CW, lines, { bg: BLUE, color: [255, 255, 255], bold: true, fontSize: 8.5, align: 'center', minH: 7, explicitH: h });
}

function drawGoalsSection(doc: jsPDF, goals: FinalEvaluationPdfData['goals'], y: number): number {
  const colA = 44;
  const colB = 60;
  const colC = CW - colA - colB;
  const labelsA = ['Calificación Escala Numérica', 'Calificación según el criterio de la escala', 'Comentarios Jefe Inmediato', 'Comentarios del Colaborador'];
  let cursor = y;
  cursor = sectionTitle(doc, cursor, 'EVALUACION METAS INDIVIDUALES (Valor 60%)');

  goals.forEach((goal) => {
    const scoreText = goal.score ? `:  ${goal.score}` : '';
    const criterion = criterionLabel(goal.score);
    doc.setFont(PDF_FONT, 'bold');
    const scoreLines = wrap(doc, `Puntaje de la meta ${goal.number}${scoreText}`, colB, 8);
    const h1 = heightOf(scoreLines.length, 8, 8);
    doc.setFont(PDF_FONT, 'normal');
    const criterionLines = wrap(doc, criterion, colB, 7.5);
    const managerCommentLines = wrap(doc, goal.managerComments, colB, 7.5);
    const employeeCommentLines = wrap(doc, goal.employeeComments, colB, 7.5);
    const h2 = heightOf(criterionLines.length, 8, 7.5);
    const h3 = heightOf(managerCommentLines.length, 14, 7.5);
    let h4 = heightOf(employeeCommentLines.length, 14, 7.5);
    const hMeta = h1 + h2;
    const resultText = goal.result ? `Medición y Resultados:\n${goal.result}` : 'Medición y Resultados:';
    const descriptionText = goal.description ? `Descripción de la meta\n${goal.description}` : 'Descripción de la meta';
    const resultLines = wrap(doc, resultText, colC, 7.5);
    const descriptionLines = wrap(doc, descriptionText, colC, 7.5);
    const hRes = Math.max(24, heightOf(resultLines.length, 24, 7.5) + 4);
    let hDesc = Math.max(18, heightOf(descriptionLines.length, 18, 7.5) + 4);
    const leftTotal = h1 + h2 + h3 + h4;
    const rightTotal = hMeta + hRes + hDesc;
    if (rightTotal > leftTotal) h4 += rightTotal - leftTotal;
    if (leftTotal > rightTotal) hDesc += leftTotal - rightTotal;
    const blockH = Math.max(h1 + h2 + h3 + h4, hMeta + hRes + hDesc);
    cursor = flowBlock(doc, cursor, [
      {
        x: M,
        w: colA,
        subs: labelsA.map((label, index) => {
          const [h, lines] = [[h1, wrap(doc, label, colA, 7.5)], [h2, wrap(doc, label, colA, 7.5)], [h3, wrap(doc, label, colA, 7.5)], [h4, wrap(doc, label, colA, 7.5)]][index] as [number, string[]];
          return { lines, h, style: { bg: BLUE, color: [255, 255, 255] as [number, number, number], bold: true, fontSize: 7.5 } };
        }),
      },
      {
        x: M + colA,
        w: colB,
        subs: [
          { lines: scoreLines, h: h1, style: { bold: true, fontSize: 8 } },
          { lines: criterionLines, h: h2, style: { fontSize: 7.5 } },
          { lines: managerCommentLines, h: h3, style: { fontSize: 7.5 } },
          { lines: employeeCommentLines, h: h4, style: { fontSize: 7.5 } },
        ],
      },
      {
        x: M + colA + colB,
        w: colC,
        subs: [
          { lines: wrap(doc, `Meta No. ${goal.number}`, colC, 8), h: hMeta, style: { bg: BLUE, color: [255, 255, 255] as [number, number, number], bold: true, align: 'center' as const, fontSize: 8 } },
          { lines: resultLines, h: hRes, style: { fontSize: 7.5 } },
          { lines: descriptionLines, h: hDesc, style: { fontSize: 7.5 } },
        ],
      },
    ], blockH);
  });

  const scored = goals.filter((goal) => goal.score !== '');
  const total = scored.reduce((sum, goal) => sum + Number(goal.score), 0);
  const average = scored.length ? (total / scored.length).toFixed(1) : '0';
  cursor = totalsRow(doc, cursor, 'Suma de Calificación Evaluación de Metas', String(total));
  cursor = totalsRow(doc, cursor, 'Promedio de Calificación Evaluación de Metas', average);
  return cursor;
}

function totalsRow(doc: jsPDF, cursor: number, label: string, value: string): number {
  const valueW = 30;
  const labelLines = wrapBold(doc, label, CW - valueW, 7.5);
  const valueLines = wrap(doc, value, valueW, 8);
  const h = Math.max(8, heightOf(labelLines.length, 8, 7.5), heightOf(valueLines.length, 8, 8));
  return flowBlock(doc, cursor, [
    { x: M, w: CW - valueW, subs: [{ lines: labelLines, h, style: { bg: BLUE, color: [255, 255, 255] as [number, number, number], bold: true, fontSize: 7.5 } }] },
    { x: M + CW - valueW, w: valueW, subs: [{ lines: valueLines, h, style: { bg: GRAY, fontSize: 8, align: 'center' as const } }] },
  ], h);
}

function drawCompetenciesSection(doc: jsPDF, data: FinalEvaluationPdfData, y: number): number {
  const colA = 44;
  const colB = 60;
  const colC = CW - colA - colB;
  const labelsA = ['Calificación Escala Numérica', 'Calificación según el criterio de la escala'];

  let cursor = y;
  cursor = sectionTitle(doc, cursor, 'EVALUACION COMPETENCIAS CONDUCTUALES Y HABILIDADES TECNICAS (Valor 40%)');

  data.competencies.forEach((competency) => {
    const scoreText = competency.score ? `:  ${competency.score}` : '';
    const criterion = criterionLabel(competency.score);
    const definedName = data.definedCompetencies?.[competency.number];
    const competencyHeader = `Competencia Conductual/Habilidad No. ${competency.number}${definedName ? `: ${definedName}` : ''}`;
    const h1 = heightOf(wrap(doc, `Puntaje de competencia ${competency.number}${scoreText}`, colB, 8).length, 8, 8);
    let h2 = heightOf(wrap(doc, criterion, colB, 7.5).length, 8, 7.5);
    doc.setFont(PDF_FONT, 'bold');
    const headerLines = wrap(doc, competencyHeader, colC, 8);
    const hMeta = Math.max(8, heightOf(headerLines.length, 8, 8));
    doc.setFont(PDF_FONT, 'normal');
    const expText = competency.description ? `Explicación de la competencia conductual/habilidad:\n${competency.description}` : 'Explicación de la competencia conductual/habilidad:';
    let hExp = Math.max(24, heightOf(wrap(doc, expText, colC, 7.5).length, 24, 7.5) + 4);
    const leftTotal = h1 + h2;
    const rightTotal = hMeta + hExp;
    if (rightTotal > leftTotal) h2 += rightTotal - leftTotal;
    if (leftTotal > rightTotal) hExp += leftTotal - rightTotal;
    const blockH = Math.max(h1 + h2, hMeta + hExp);
    cursor = flowBlock(doc, cursor, [
      {
        x: M,
        w: colA,
        subs: labelsA.map((label, index) => {
          const [h, lines] = [[h1, wrap(doc, label, colA, 7.5)], [h2, wrap(doc, label, colA, 7.5)]][index] as [number, string[]];
          return { lines, h, style: { bg: BLUE, color: [255, 255, 255] as [number, number, number], bold: true, fontSize: 7.5 } };
        }),
      },
      {
        x: M + colA,
        w: colB,
        subs: [
          { lines: wrap(doc, `Puntaje de competencia ${competency.number}${scoreText}`, colB, 8), h: h1, style: { bold: true, fontSize: 8 } },
          { lines: wrap(doc, criterion, colB, 7.5), h: h2, style: { fontSize: 7.5 } },
        ],
      },
      {
        x: M + colA + colB,
        w: colC,
        subs: [
          { lines: headerLines, h: hMeta, style: { bg: BLUE, color: [255, 255, 255] as [number, number, number], bold: true, align: 'center' as const, fontSize: 8 } },
          { lines: wrap(doc, expText, colC, 7.5), h: hExp, style: { fontSize: 7.5 } },
        ],
      },
    ], blockH);
  });

  cursor += sectionTitle(doc, cursor, 'Comentarios de la sección de Evaluación de Competencias Conductuales y Habilidades Técnicas');
  const commentRows: [string, string][] = [
    ['Comentarios Jefe Inmediato', data.competencyManagerComments],
    ['Comentarios del Colaborador', data.competencyEmployeeComments],
  ];
  commentRows.forEach(([label, value]) => {
    const h = Math.max(14, heightOf(wrapBold(doc, label, colA, 7.5).length, 14, 7.5), heightOf(wrap(doc, value, CW - colA, 7.5).length, 14, 7.5));
    cursor = flowBlock(doc, cursor, [
      { x: M, w: colA, subs: [{ lines: wrapBold(doc, label, colA, 7.5), h, style: { bg: BLUE, color: [255, 255, 255] as [number, number, number], bold: true, fontSize: 7.5 } }] },
      { x: M + colA, w: CW - colA, subs: [{ lines: wrap(doc, value, CW - colA, 7.5), h, style: { fontSize: 7.5 } }] },
    ], h);
  });

  const scored = data.competencies.filter((competency) => competency.score !== '');
  const total = scored.reduce((sum, competency) => sum + Number(competency.score), 0);
  const average = scored.length ? (total / scored.length).toFixed(1) : '0';
  cursor = totalsRow(doc, cursor, 'Suma de Calificación Evaluación de Competencias Conductuales y Habilidades Técnicas', String(total));
  cursor = totalsRow(doc, cursor, 'Promedio de Calificación evaluación de Competencias Conductuales y Habilidades Técnicas', average);
  return cursor;
}

function drawSummarySection(doc: jsPDF, data: FinalEvaluationPdfData, y: number): number {
  let cursor = y;
  cursor += sectionTitle(doc, cursor, 'RESUMEN FINAL DE DESEMPEÑO');

  const summaryRows: [string, string][] = [
    ['Resumen del desempeño por parte del colaborador', data.employeeSummary],
    ['Resumen del desempeño por parte del Jefe', data.managerSummary],
  ];
  summaryRows.forEach(([label, value]) => {
    const h = Math.max(20, heightOf(wrapBold(doc, label, 58, 7.5).length, 20, 7.5), heightOf(wrap(doc, value, CW - 58, 7.5).length, 20, 7.5));
    cursor = flowBlock(doc, cursor, [
      { x: M, w: 58, subs: [{ lines: wrapBold(doc, label, 58, 7.5), h, style: { bg: BLUE, color: [255, 255, 255] as [number, number, number], bold: true, fontSize: 7.5 } }] },
      { x: M + 58, w: CW - 58, subs: [{ lines: wrap(doc, value, CW - 58, 7.5), h, style: { fontSize: 7.5 } }] },
    ], h);
  });

  const scoredGoals = data.goals.filter((goal) => goal.score !== '');
  const goalsTotal = scoredGoals.reduce((sum, goal) => sum + Number(goal.score), 0);
  const goalsAverage = scoredGoals.length ? goalsTotal / scoredGoals.length : 0;
  const scoredCompetencies = data.competencies.filter((competency) => competency.score !== '');
  const competenciesTotal = scoredCompetencies.reduce((sum, competency) => sum + Number(competency.score), 0);
  const competenciesAverage = scoredCompetencies.length ? competenciesTotal / scoredCompetencies.length : 0;
  const finalScore = (goalsAverage * 0.6 + competenciesAverage * 0.4).toFixed(1);

  cursor = totalsRow(doc, cursor, 'Promedio de calificación evaluación de metas x Ponderación (60%)', (goalsAverage * 0.6).toFixed(1));
  cursor = totalsRow(doc, cursor, 'Promedio de calificación evaluación de competencias conductuales y habilidades técnicas x Ponderación (40%)', (competenciesAverage * 0.4).toFixed(1));
  cursor = totalsRow(doc, cursor, 'Promedio de desempeño total', finalScore);
  cursor = totalsRow(doc, cursor, 'Criterio de la escala de cumplimiento', criterionLabel(finalScore));
  return cursor;
}

function drawDevelopmentPlanSection(doc: jsPDF, data: FinalEvaluationPdfData, y: number): number {
  const labelW = 58;
  const valueW = CW - labelW;
  let cursor = y;
  cursor += sectionTitle(doc, cursor, 'PLAN DE DESARROLLO (Enfóquese en 2 o 3 necesidades de desarrollo)');
  data.developmentPlans.forEach((plan) => {
    const rows: { label: string; value: string; minH: number; blue: boolean }[] = [
      { label: `${plan.number}. ¿Cuál es la necesidad de Desarrollo? (Habilidad/Conocimiento/Conducta)`, value: plan.need, minH: 18, blue: true },
      { label: '¿Cómo abordará su Desarrollo?', value: plan.action, minH: 12, blue: false },
      { label: 'Periodo de Tiempo', value: plan.period, minH: 10, blue: false },
      { label: '¿Cómo va a dar seguimiento a sus avances?', value: plan.followup, minH: 12, blue: false },
    ];
    const heights = rows.map((row) => Math.max(row.minH, heightOf((row.blue ? wrapBold(doc, row.label, labelW, 7.5) : wrap(doc, row.label, labelW, 7.5)).length, row.minH, 7.5), heightOf(wrap(doc, row.value, valueW, 7.5).length, row.minH, 7.5)));
    const blockH = heights.reduce((total, height) => total + height, 0);
    cursor = flowBlock(doc, cursor, [
      {
        x: M,
        w: labelW,
        subs: rows.map((row, index) => ({ lines: row.blue ? wrapBold(doc, row.label, labelW, 7.5) : wrap(doc, row.label, labelW, 7.5), h: heights[index], style: { bg: row.blue ? BLUE : GRAY, color: row.blue ? [255, 255, 255] as [number, number, number] : DARK, bold: row.blue, fontSize: 7.5 } })),
      },
      {
        x: M + labelW,
        w: valueW,
        subs: rows.map((row, index) => ({ lines: wrap(doc, row.value, valueW, 7.5), h: heights[index], style: { fontSize: 7.5 } })),
      },
    ], blockH);
  });

  return cursor;
}

function drawSignaturesSection(doc: jsPDF, data: FinalEvaluationPdfData, y: number): number {
  const labelW = 58;
  const signatureW = 78;
  const dateLabelW = 25;
  const dateW = CW - labelW - signatureW - dateLabelW;
  let cursor = sectionTitle(doc, y, 'FIRMAS');

  const rows: [string, string, string][] = [
    ['Firma del Jefe Inmediato', data.signatures.manager, data.signatures.managerDate],
    ['Firma del Colaborador', data.signatures.employee, data.signatures.employeeDate],
    ['Firma de Recursos Humanos', data.signatures.hr, data.signatures.hrDate],
  ];
  rows.forEach(([label, signature, date]) => {
    const h = Math.max(
      14,
      heightOf(wrap(doc, label, labelW, 7.5).length, 14, 7.5),
      heightOf(wrap(doc, signature, signatureW, 7.5).length, 14, 7.5),
      heightOf(wrap(doc, 'Fecha', dateLabelW, 7.5).length, 14, 7.5),
      heightOf(wrap(doc, fmtDate(date), dateW, 7.5).length, 14, 7.5),
    );
    cursor = flowBlock(doc, cursor, [
      { x: M, w: labelW, subs: [{ lines: wrap(doc, label, labelW, 7.5), h, style: { bg: BLUE, color: [255, 255, 255] as [number, number, number], fontSize: 7.5 } }] },
      { x: M + labelW, w: signatureW, subs: [{ lines: wrap(doc, signature, signatureW, 7.5), h, style: { fontSize: 7.5 } }] },
      { x: M + labelW + signatureW, w: dateLabelW, subs: [{ lines: wrap(doc, 'Fecha', dateLabelW, 7.5), h, style: { bg: BLUE, color: [255, 255, 255] as [number, number, number], align: 'center' as const, fontSize: 7.5 } }] },
      { x: M + labelW + signatureW + dateLabelW, w: dateW, subs: [{ lines: wrap(doc, fmtDate(date), dateW, 7.5), h, style: { align: 'center' as const, fontSize: 7.5 } }] },
    ], h);
  });

  return cursor;
}

export async function generateFinalEvaluationPdf(data: FinalEvaluationPdfData): Promise<Blob> {
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'letter' });
  await loadPdfFonts(doc);
  const logo = await loadLogo();
  doc.setPage(1);
  let y = drawHeader(doc, data, logo);
  y = drawInfoSection(doc, data, y);
  y = drawRatingScale(doc, y);
  y = drawGoalsSection(doc, data.goals, y);
  const compY = drawCompetenciesSection(doc, data, y);
  const summaryY = drawSummarySection(doc, data, compY);
  const developmentY = drawDevelopmentPlanSection(doc, data, summaryY);
  drawSignaturesSection(doc, data, developmentY);
  return doc.output('blob');
}
