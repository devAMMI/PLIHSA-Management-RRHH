import jsPDF from 'jspdf';

const BLUE: [number, number, number] = [36, 85, 126]; // #24557E
const GRAY: [number, number, number] = [217, 217, 217]; // #D9D9D9
const BORDER: [number, number, number] = [100, 116, 139];
const DARK: [number, number, number] = [15, 23, 42];
const MUTED: [number, number, number] = [71, 85, 105];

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
  competencyManagerComments: string;
  competencyEmployeeComments: string;
  employeeSummary: string;
  managerSummary: string;
  totalGoals: number;
  averageGoals: string;
  totalCompetencies: number;
  averageCompetencies: string;
  finalScore: string;
  developmentPlans: { number: number; need: string; action: string; period: string; followup: string }[];
  signatures: { manager: string; managerDate: string; employee: string; employeeDate: string; hr: string; hrDate: string };
}

function fmtDate(iso: string): string {
  if (!iso) return '';
  const parts = iso.split('-');
  return parts.length === 3 ? `${parts[2]}/${parts[1]}/${parts[0]}` : iso;
}

function criterionLabel(score: string): string {
  const value = Number(score);
  if (!value) return 'Seleccione una calificación para mostrar el criterio.';
  if (value === 10) return 'Excede Expectativas';
  if (value >= 8) return 'Cumple Expectativas';
  if (value >= 6) return 'Desempeño a Mejorar';
  return 'Debajo de Expectativas';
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
  leadPad?: number;
}

function cellLines(doc: jsPDF, x: number, y: number, w: number, lines: string[], style: CellStyle): number {
  const fontSize = style.fontSize ?? 8;
  const naturalH = heightOf(lines.length, style.minH ?? 7, fontSize);
  const h = Math.max(style.explicitH ?? 0, naturalH);
  if (style.bg) {
    doc.setFillColor(style.bg[0], style.bg[1], style.bg[2]);
    doc.rect(x, y, w, h, 'F');
  }
  doc.setDrawColor(...BORDER);
  doc.setLineWidth(0.25);
  doc.rect(x, y, w, h, 'S');
  doc.setTextColor(...(style.color ?? DARK));
  doc.setFont('helvetica', style.bold ? 'bold' : 'normal');
  doc.setFontSize(fontSize);
  const lh = LINE * fontSize / 8;
  let ty = y + (h - lines.length * lh) / 2 + fontSize * 0.32;
  lines.forEach((line) => {
    if (style.align === 'center') doc.text(line, x + w / 2, ty, { align: 'center' });
    else doc.text(line, x + PAD, ty);
    ty += lh;
  });
  return h;
}

function cell(doc: jsPDF, x: number, y: number, w: number, text: string, style: CellStyle = {}): number {
  return cellLines(doc, x, y, w, wrap(doc, text, w, style.fontSize ?? 8), style);
}

function sectionTitle(doc: jsPDF, y: number, text: string, centered = false): number {
  return cell(doc, M, y, CW, text, { bg: BLUE, color: [255, 255, 255], bold: true, fontSize: 8.5, align: centered ? 'center' : 'left', minH: 7 });
}

function ensureSpace(doc: jsPDF, y: number, needed: number): number {
  if (y + needed > PAGE_H - M) {
    doc.addPage();
    doc.setPage(doc.getNumberOfPages());
    return M;
  }
  return y;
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
  const metaRows = ['Código: PL-RH-P-002-F02', 'Versión: 01', 'Fecha de Revisión: 09/07/2025'];
  const metaFontSize = 6.5;
  const rowH = 8;
  const metaHeights = metaRows.map((row) => Math.max(rowH, heightOf(wrap(doc, row, metaW, metaFontSize).length, rowH, metaFontSize)));
  const headerH = metaHeights.reduce((total, height) => total + height, 0);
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
  let ty = M + (headerH - titleLines.length * 5.2) / 2 + 4;
  titleLines.forEach((line) => {
    doc.text(line, x + titleW / 2, ty, { align: 'center' });
    ty += 5.2;
  });
  x += titleW;
  let metaY = M;
  metaRows.forEach((row, index) => {
    cell(doc, x, metaY, metaW, row, { fontSize: metaFontSize, minH: metaHeights[index], explicitH: metaHeights[index] });
    metaY += metaHeights[index];
  });
  return M + headerH;
}

function drawInfoSection(doc: jsPDF, data: FinalEvaluationPdfData, y: number): number {
  const labelW = 58;
  const halfW = (CW - labelW * 2) / 2;
  let cursor = y;

  const rowFull = (label: string, value: string) => {
    const h = Math.max(8, heightOf(wrap(doc, label, labelW, 7.5).length, 8, 7.5), heightOf(wrap(doc, value, CW - labelW, 8.5).length, 8, 8.5));
    cell(doc, M, cursor, labelW, label, { bg: BLUE, color: [255, 255, 255], bold: true, fontSize: 7.5, minH: h, explicitH: h });
    cell(doc, M + labelW, cursor, CW - labelW, value, { bg: GRAY, fontSize: 8.5, minH: h, explicitH: h });
    cursor += h;
  };
  const rowPair = (labelA: string, valueA: string, labelB: string, valueB: string) => {
    const cells: { text: string; label: boolean; w: number }[] = [
      { text: labelA, label: true, w: labelW },
      { text: valueA, label: false, w: halfW },
      { text: labelB, label: true, w: labelW },
      { text: valueB, label: false, w: halfW },
    ];
    const heights = cells.map((c) => heightOf(wrap(doc, c.text, c.w, c.label ? 7.5 : 8.5).length, 8, c.label ? 7.5 : 8.5));
    const rowH = Math.max(8, ...heights);
    let x = M;
    cells.forEach((c) => {
      cell(doc, x, cursor, c.w, c.text, { bg: c.label ? BLUE : GRAY, color: c.label ? [255, 255, 255] : DARK, bold: c.label, fontSize: c.label ? 7.5 : 8.5, minH: rowH, explicitH: rowH });
      x += c.w;
    });
    cursor += rowH;
  };

  rowFull('Nombre del Colaborador:', data.employeeName);
  rowFull('Posición del Colaborador:', data.position);
  rowPair('Departamento:', data.department, 'Sub-departamento:', data.subDepartment);

  // Fecha de Antigüedad | Tiempo en la posición actual (Año / Meses boxes)
  const tenureRowH = Math.max(14, heightOf(wrap(doc, 'Fecha de Antigüedad (Día | Mes | Año)', labelW, 7.5).length, 14, 7.5));
  cell(doc, M, cursor, labelW, 'Fecha de Antigüedad (Día | Mes | Año)', { bg: BLUE, color: [255, 255, 255], bold: true, fontSize: 7.5, minH: tenureRowH, explicitH: tenureRowH });
  cell(doc, M + labelW, cursor, halfW, fmtDate(data.hireDate), { bg: GRAY, fontSize: 8.5, minH: tenureRowH, explicitH: tenureRowH });
  const tenureX = M + labelW + halfW;
  const tenureTotalW = CW - labelW - halfW;
  const tenureValueW = 26;
  const tenureLabelW = tenureTotalW - tenureValueW;
  cell(doc, tenureX, cursor, tenureLabelW, 'Tiempo en la posición actual:', { bg: BLUE, color: [255, 255, 255], bold: true, fontSize: 7.5, minH: tenureRowH, explicitH: tenureRowH });
  const half = tenureValueW / 2;
  cell(doc, tenureX + tenureLabelW, cursor, half, `Año  ${data.tenure.years}`, { bg: GRAY, fontSize: 8, align: 'center', minH: tenureRowH, explicitH: tenureRowH });
  cell(doc, tenureX + tenureLabelW + half, cursor, half, `Meses  ${data.tenure.months}`, { bg: GRAY, fontSize: 8, align: 'center', minH: tenureRowH, explicitH: tenureRowH });
  cursor += tenureRowH;

  rowPair('Jefe Inmediato:', data.manager, 'Fecha de Evaluación (Día | Mes | Año):', fmtDate(data.evaluationDate));
  return cursor;
}

function drawRatingScale(doc: jsPDF, y: number): number {
  const titleH = 7;
  const textFontSize = 7.5;
  const lineH = 3.6;
  const paragraphGap = 1;
  const textX = M + 3;
  const textW = CW - 6;
  const paragraphs = [
    'Excede Expectativas (10): Consistentemente desempeña y cumple los requerimientos más allá de los estándares, entregando resultados de alta calidad y excelencia.',
    'Cumple Expectativas (8-9): Consistentemente desempeña y cumple los requerimientos, entregando calidad en los resultados.',
    'Desempeño a Mejorar (6-7): No es consistente en el desempeño y cumplimiento de los requerimientos o entrega de resultados, pero demuestra deseo de mejorar su desempeño para cumplir los requerimientos y entregar resultados de calidad.',
    'Debajo de Expectativas (1-5): Falla consistentemente en el desempeño y cumplimiento de los requerimientos y no entrega resultados de calidad.',
  ];
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(textFontSize);
  const paragraphLines = paragraphs.map((paragraph) => doc.splitTextToSize(paragraph, textW) as string[]);
  const textH = paragraphLines.reduce((total, lines) => total + lines.length * lineH + paragraphGap, 0);
  const totalH = titleH + textH + 4;

  doc.setFillColor(255, 255, 255);
  doc.rect(M, y, CW, totalH, 'F');
  cell(doc, M, y, CW, 'Escala de Calificación- Para el Proceso de Evaluación del desempeño', {
    bg: BLUE,
    color: [255, 255, 255],
    bold: true,
    fontSize: 8,
    minH: titleH,
    explicitH: titleH,
  });

  doc.setTextColor(...DARK);
  let ty = y + titleH + 4;
  paragraphLines.forEach((lines) => {
    lines.forEach((line) => {
      doc.text(line, textX, ty);
      ty += lineH;
    });
    ty += paragraphGap;
  });

  doc.setDrawColor(...BORDER);
  doc.setLineWidth(0.35);
  doc.rect(M, y, CW, totalH, 'S');
  return y + totalH + 2;
}

function drawGoalBlocks(doc: jsPDF, data: FinalEvaluationPdfData, y: number): number {
  let cursor = ensureSpace(doc, y, 67);
  cursor = sectionTitle(doc, cursor, 'EVALUACION METAS INDIVIDUALES (Valor 60%)', true);
  const colA = 44;
  const colB = 60;
  const colC = CW - colA - colB;
  const labelsA = ['Calificación Escala Numérica', 'Calificación según el criterio de la escala', 'Comentarios Jefe Inmediato', 'Comentarios del Colaborador'];

  data.goals.forEach((goal) => {
    const scoreText = goal.score ? `:  ${goal.score}` : '';
    const h1 = heightOf(wrap(doc, `Puntaje de la meta ${goal.number}${scoreText}`, colB, 8).length, 8, 8);
    const criterion = criterionLabel(goal.score);
    const h2 = heightOf(wrap(doc, criterion, colB, 7.5).length, 8, 7.5);
    const h3 = heightOf(wrap(doc, goal.managerComments, colB, 7.5).length, 14, 7.5);
    let h4 = heightOf(wrap(doc, goal.employeeComments, colB, 7.5).length, 14, 7.5);

    const hMeta = 8;
    const resultText = goal.result ? `Medición y Resultados:\n${goal.result}` : 'Medición y Resultados:';
    const descriptionText = goal.description ? `Descripción de la meta\n${goal.description}` : 'Descripción de la meta';
    const hRes = Math.max(24, heightOf(wrap(doc, resultText, colC, 7.5).length, 24, 7.5) + 4);
    const hDesc = Math.max(18, heightOf(wrap(doc, descriptionText, colC, 7.5).length, 18, 7.5) + 4);
    const colCTotal = hMeta + hRes + hDesc;
    const colBTotal = h1 + h2 + h3 + h4;
    if (colCTotal > colBTotal) h4 += colCTotal - colBTotal;
    const blockH = Math.max(colBTotal, colCTotal);
    const h4Final = h4 + Math.max(0, blockH - (h1 + h2 + h3 + h4));

    cursor = ensureSpace(doc, cursor, blockH + 2);

    // Column A — blue labels
    let ry = cursor;
    const heightsB = [h1, h2, h3, h4Final];
    labelsA.forEach((label, index) => {
      cell(doc, M, ry, colA, label, { bg: BLUE, color: [255, 255, 255], bold: true, fontSize: 7.5, minH: heightsB[index], explicitH: heightsB[index] });
      ry += heightsB[index];
    });

    // Column B — values
    ry = cursor;
    cell(doc, M + colA, ry, colB, `Puntaje de la meta ${goal.number}${scoreText}`, { fontSize: 8, bold: true, minH: h1, explicitH: h1 });
    ry += h1;
    cell(doc, M + colA, ry, colB, criterion, { fontSize: 7.5, color: MUTED, minH: h2, explicitH: h2 });
    ry += h2;
    cell(doc, M + colA, ry, colB, goal.managerComments, { fontSize: 7.5, minH: h3, explicitH: h3 });
    ry += h3;
    cell(doc, M + colA, ry, colB, goal.employeeComments, { fontSize: 7.5, minH: h4Final, explicitH: h4Final });

    // Column C — meta header + medición + descripción
    ry = cursor;
    cell(doc, M + colA + colB, ry, colC, `Meta No. ${goal.number}`, { bg: BLUE, color: [255, 255, 255], bold: true, align: 'center', fontSize: 8, minH: hMeta, explicitH: hMeta });
    ry += hMeta;
    cell(doc, M + colA + colB, ry, colC, resultText, { fontSize: 7.5, minH: hRes, explicitH: hRes, leadPad: 0 });
    ry += hRes;
    cell(doc, M + colA + colB, ry, colC, descriptionText, { fontSize: 7.5, minH: hDesc, explicitH: hDesc });

    cursor += blockH;
  });

  cursor = ensureSpace(doc, cursor, 12);
  const valueW = 30;
  const h = Math.max(8, heightOf(wrap(doc, 'Suma de Calificación Evaluación de Metas', CW - valueW, 7.5).length, 8, 7.5));
  cell(doc, M, cursor, CW - valueW, 'Suma de Calificación Evaluación de Metas', { bg: BLUE, color: [255, 255, 255], bold: true, fontSize: 7.5, minH: h, explicitH: h });
  cell(doc, M + CW - valueW, cursor, valueW, String(data.totalGoals), { bg: GRAY, bold: true, align: 'center', fontSize: 8, minH: h, explicitH: h });
  cursor += h;
  const h2r = Math.max(8, heightOf(wrap(doc, 'Promedio de Calificación Evaluación de Metas', CW - valueW, 7.5).length, 8, 7.5));
  cell(doc, M, cursor, CW - valueW, 'Promedio de Calificación Evaluación de Metas', { bg: BLUE, color: [255, 255, 255], bold: true, fontSize: 7.5, minH: h2r, explicitH: h2r });
  cell(doc, M + CW - valueW, cursor, valueW, data.averageGoals, { bg: GRAY, bold: true, align: 'center', fontSize: 8, minH: h2r, explicitH: h2r });
  return cursor + h2r;
}

function drawCompetenciesPage(doc: jsPDF, data: FinalEvaluationPdfData, y: number): number {
  let cursor = ensureSpace(doc, y, 37);
  cursor = sectionTitle(doc, cursor, 'EVALUACION COMPETENCIAS CONDUCTUALES Y HABILIDADES TECNICAS (40%)', true);
  const colA = 44;
  const colB = 60;
  const colC = CW - colA - colB;

  data.competencies.forEach((competency) => {
    const scoreText = competency.score ? `:  ${competency.score}` : '';
    const h1 = heightOf(wrap(doc, `Puntaje de competencia ${competency.number}${scoreText}`, colB, 8).length, 8, 8);
    const criterion = criterionLabel(competency.score);
    const h2 = heightOf(wrap(doc, criterion, colB, 7.5).length, 8, 7.5);
    const hHead = heightOf(wrap(doc, `Competencia Conductual/Habilidad No. ${competency.number}`, colC, 8).length, 10, 8);
    const explanationText = competency.description ? `Explicación de la competencia conductual/habilidad:\n${competency.description}` : 'Explicación de la competencia conductual/habilidad:';
    const hExp = Math.max(18, heightOf(wrap(doc, explanationText, colC, 7.5).length, 18, 7.5) + 4);
    const colBTotal = h1 + h2;
    const colCTotal = hHead + hExp;
    const blockH = Math.max(colBTotal, colCTotal);
    const hExpFinal = hExp + Math.max(0, blockH - colCTotal);
    const h2Final = h2 + Math.max(0, blockH - colBTotal - (hExpFinal - hExp));

    cursor = ensureSpace(doc, cursor, blockH + 2);

    cell(doc, M, cursor, colA, 'Calificación Escala Numérica', { bg: BLUE, color: [255, 255, 255], bold: true, fontSize: 7.5, minH: h1, explicitH: h1 });
    cell(doc, M + colA, cursor, colB, `Puntaje de competencia ${competency.number}${scoreText}`, { fontSize: 8, bold: true, minH: h1, explicitH: h1 });
    cell(doc, M + colA + colB, cursor, colC, `Competencia Conductual/Habilidad No. ${competency.number}`, { bg: BLUE, color: [255, 255, 255], bold: true, align: 'center', fontSize: 8, minH: hHead, explicitH: hHead });

    const ry2 = cursor + h1;
    cell(doc, M, ry2, colA, 'Calificación según el criterio de la escala', { bg: BLUE, color: [255, 255, 255], bold: true, fontSize: 7.5, minH: h2Final, explicitH: h2Final });
    cell(doc, M + colA, ry2, colB, criterion, { fontSize: 7.5, color: MUTED, minH: h2Final, explicitH: h2Final });
    cell(doc, M + colA + colB, ry2, colC, explanationText, { fontSize: 7.5, minH: hExpFinal, explicitH: hExpFinal });

    cursor += blockH;
  });

  cursor = ensureSpace(doc, cursor, 24);
  cursor = sectionTitle(doc, cursor, 'Comentarios de la sección de Evaluación de Competencias Conductuales y Habilidades Técnicas', true);

  const commentRow = (label: string, value: string) => {
    const h = Math.max(14, heightOf(wrap(doc, value, CW - colA, 7.5).length, 14, 7.5));
    cursor = ensureSpace(doc, cursor, h);
    cell(doc, M, cursor, colA, label, { bg: BLUE, color: [255, 255, 255], bold: true, fontSize: 7.5, minH: h, explicitH: h });
    cell(doc, M + colA, cursor, CW - colA, value, { bg: null as unknown as [number, number, number], fontSize: 7.5, minH: h, explicitH: h });
    cursor += h;
  };
  commentRow('Comentarios Jefe Inmediato', data.competencyManagerComments);
  commentRow('Comentarios del Colaborador', data.competencyEmployeeComments);

  cursor = ensureSpace(doc, cursor, 24);
  const valueW = 30;
  const totals: [string, string][] = [
    ['Suma de Calificación Evaluación de Competencias Conductuales y Habilidades Técnicas', String(data.totalCompetencies)],
    ['Promedio de Calificación evaluación de Competencias Conductuales y Habilidades Técnicas', data.averageCompetencies],
  ];
  totals.forEach(([label, value]) => {
    const h = Math.max(8, heightOf(wrap(doc, label, CW - valueW, 7.5).length, 8, 7.5), heightOf(wrap(doc, value, valueW, 8).length, 8, 8));
    cell(doc, M, cursor, CW - valueW, label, { bg: BLUE, color: [255, 255, 255], bold: true, fontSize: 7.5, minH: h, explicitH: h });
    cell(doc, M + CW - valueW, cursor, valueW, value, { bg: GRAY, bold: true, align: 'center', fontSize: 8, minH: h, explicitH: h });
    cursor += h;
  });
  return cursor;
}

function drawSummaryPage(doc: jsPDF, data: FinalEvaluationPdfData, y: number): number {
  let cursor = ensureSpace(doc, y, 25);
  cursor = sectionTitle(doc, cursor, 'RESUMEN FINAL DE DESEMPEÑO', true);
  const labelW = 46;

  const summaryRow = (label: string, value: string) => {
    const h = Math.max(18, heightOf(wrap(doc, label, labelW, 7.5).length, 18, 7.5), heightOf(wrap(doc, value, CW - labelW, 7.5).length, 18, 7.5));
    cursor = ensureSpace(doc, cursor, h);
    cell(doc, M, cursor, labelW, label, { bg: BLUE, color: [255, 255, 255], bold: true, fontSize: 7.5, minH: h, explicitH: h });
    cell(doc, M + labelW, cursor, CW - labelW, value, { fontSize: 7.5, minH: h, explicitH: h });
    cursor += h;
  };
  summaryRow('Resumen del desempeño por parte del colaborador', data.employeeSummary);
  summaryRow('Resumen del desempeño por parte del Jefe', data.managerSummary);

  cursor = ensureSpace(doc, cursor, 40);
  const valueW = 30;
  const totals: [string, string][] = [
    ['Promedio de calificación evaluación de metas x Ponderación (60%)', (Number(data.averageGoals) * 0.6).toFixed(1)],
    ['Promedio de calificación evaluación de competencias conductuales y habilidades técnicas x Ponderación (40%)', (Number(data.averageCompetencies) * 0.4).toFixed(1)],
    ['Promedio de desempeño total', data.finalScore],
    ['Criterio de la escala de cumplimiento', criterionLabel(data.finalScore)],
  ];
  totals.forEach(([label, value]) => {
    const h = Math.max(8, heightOf(wrap(doc, label, CW - valueW, 7.5).length, 8, 7.5), heightOf(wrap(doc, value, valueW, 8).length, 8, 8));
    cell(doc, M, cursor, CW - valueW, label, { bg: BLUE, color: [255, 255, 255], bold: true, fontSize: 7.5, minH: h, explicitH: h });
    cell(doc, M + CW - valueW, cursor, valueW, value, { bg: GRAY, bold: true, align: 'center', fontSize: 8, minH: h, explicitH: h });
    cursor += h;
  });

  cursor = ensureSpace(doc, cursor, 60);
  cursor = sectionTitle(doc, cursor, 'PLAN DE DESARROLLO (Enfóquese en 2 o 3 necesidades de desarrollo)');
  const leftW = 52;
  const rightW = CW - leftW;
  const leftLabels = ['¿Cuál es la necesidad de Desarrollo? (Habilidad/Conocimiento/Conducta)', '¿Cómo abordará su Desarrollo?', 'Periodo de Tiempo', '¿Cómo va a dar seguimiento a sus avances?'];
  const valuesOf = (plan: { number: number; need: string; action: string; period: string; followup: string }) => [plan.need, plan.action, plan.period, plan.followup];

  data.developmentPlans.forEach((plan) => {
    const values = valuesOf(plan);
    const heights = values.map((value, index) => Math.max(indexedMinH(index), heightOf(wrap(doc, value, rightW, 7.5).length, 8, 7.5), heightOf(wrap(doc, leftLabels[index], leftW, 7).length, 8, 7)));
    function indexedMinH(index: number): number {
      return index === 0 ? 14 : 8;
    }
    const blockH = heights.reduce((a, b) => a + b, 0);
    cursor = ensureSpace(doc, cursor, blockH);

    let ry = cursor;
    leftLabels.forEach((label, index) => {
      cell(doc, M, ry, leftW, label, { bg: index === 0 ? BLUE : GRAY, color: index === 0 ? [255, 255, 255] : DARK, bold: index === 0, fontSize: 7, minH: heights[index], explicitH: heights[index] });
      ry += heights[index];
    });
    ry = cursor;
    values.forEach((value, index) => {
      cell(doc, M + leftW, ry, rightW, value, { fontSize: 7.5, minH: heights[index], explicitH: heights[index] });
      ry += heights[index];
    });
    cursor += blockH;
  });

  const signRow = (label: string, name: string, date: string) => {
    cursor = ensureSpace(doc, cursor, 10);
    const nameW = CW - labelW - 20 - 30;
    const h = Math.max(10, heightOf(wrap(doc, label, labelW, 7.5).length, 10, 7.5), heightOf(wrap(doc, name, nameW, 8).length, 10, 8), heightOf(wrap(doc, 'Fecha', 20, 7.5).length, 10, 7.5), heightOf(wrap(doc, fmtDate(date), 30, 8).length, 10, 8));
    let x = M;
    x += cell(doc, x, cursor, labelW, label, { bg: BLUE, color: [255, 255, 255], bold: true, fontSize: 7.5, minH: h, explicitH: h });
    x += cell(doc, x, cursor, nameW, name, { fontSize: 8, minH: h, explicitH: h });
    x += cell(doc, x, cursor, 20, 'Fecha', { bg: BLUE, color: [255, 255, 255], bold: true, align: 'center', fontSize: 7.5, minH: h, explicitH: h });
    cell(doc, x, cursor, 30, fmtDate(date), { fontSize: 8, minH: h, explicitH: h });
    cursor += h;
  };
  signRow('Firma del Jefe Inmediato', data.signatures.manager, data.signatures.managerDate);
  signRow('Firma del Colaborador', data.signatures.employee, data.signatures.employeeDate);
  signRow('Firma de Recursos Humanos', data.signatures.hr, data.signatures.hrDate);
  return cursor;
}

function drawFirstPage(doc: jsPDF, data: FinalEvaluationPdfData, logo: { dataUrl: string; ratio: number } | null): void {
  doc.setPage(1);
  let y = M;
  y = drawHeader(doc, data, logo);
  y = drawInfoSection(doc, data, y);
  y = drawRatingScale(doc, y);
  drawGoalBlocks(doc, data, y);
}

export async function generateFinalEvaluationPdf(data: FinalEvaluationPdfData): Promise<Blob> {
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'letter' });
  const logo = await loadLogo();
  drawFirstPage(doc, data, logo);
  doc.addPage();
  doc.setPage(doc.getNumberOfPages());

  let y = drawCompetenciesPage(doc, data, M);
  doc.addPage();
  doc.setPage(doc.getNumberOfPages());

  y = drawSummaryPage(doc, data, M);

  return doc.output('blob');
}
