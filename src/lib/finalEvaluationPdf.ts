import jsPDF from 'jspdf';

const BLUE: [number, number, number] = [36, 85, 126]; // #24557E
const GRAY: [number, number, number] = [217, 217, 217]; // #D9D9D9
const BORDER: [number, number, number] = [100, 116, 139];
const DARK: [number, number, number] = [15, 23, 42];

const PAGE_W = 215.9;
const PAGE_H = 279.4;
const M = 10;
const CW = PAGE_W - M * 2;
const LINE = 3.9;
const PAD = 1.6;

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
}

function cellLines(doc: jsPDF, x: number, y: number, w: number, lines: string[], style: CellStyle): number {
  const fontSize = style.fontSize ?? 8;
  const minH = style.minH ?? 7;
  const h = heightOf(lines.length, minH, fontSize);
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

function totalsRow(doc: jsPDF, y: number, pairs: [string, string][]): number {
  const valueW = 24;
  const labelW = (CW - valueW * pairs.length) / pairs.length;
  let x = M;
  let maxY = y;
  pairs.forEach(([label, value]) => {
    const h1 = cell(doc, x, y, labelW, label, { bg: BLUE, color: [255, 255, 255], bold: true, fontSize: 7.5 });
    const h2 = cell(doc, x + labelW, y, valueW, value, { bg: GRAY, bold: true, align: 'center', minH: h1 });
    x += labelW + valueW;
    maxY = Math.max(maxY, y + Math.max(h1, h2));
  });
  return maxY;
}

function ensureSpace(doc: jsPDF, y: number, needed: number): number {
  if (y + needed > PAGE_H - M) {
    doc.addPage();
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
  const logoW = 42;
  const titleW = 98;
  const metaW = CW - logoW - titleW;
  const metaRows = ['Código: PL-RH-P-002-F02', 'Versión: 01', 'Fecha de Revisión: 09/07/2025'];
  const metaH = metaRows.length * 8;
  const headerH = Math.max(26, metaH);
  let x = M;
  doc.setFillColor(255, 255, 255);
  doc.rect(x, M, logoW, headerH, 'F');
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
  metaRows.forEach((row) => {
    const h = cell(doc, x, M + metaRows.indexOf(row) * 8, metaW, row, { fontSize: 7.5, minH: 8 });
    if (h !== 8) cell(doc, x, M + metaRows.indexOf(row) * 8, metaW, row, { fontSize: 7.5, minH: h });
  });
  return M + headerH;
}

function drawInfoSection(doc: jsPDF, data: FinalEvaluationPdfData, y: number): number {
  const labelW = 45;
  const halfW = (CW - labelW) / 2;
  let cursor = y;
  const rows: { cells: { w: number; text: string; label: boolean }[]; minH?: number }[] = [
    { cells: [{ w: labelW, text: 'Nombre del Colaborador:', label: true }, { w: CW - labelW, text: data.employeeName }] },
    { cells: [{ w: labelW, text: 'Posición del Colaborador:', label: true }, { w: CW - labelW, text: data.position }] },
    { cells: [{ w: labelW, text: 'Departamento:', label: true }, { w: halfW, text: data.department }, { w: labelW, text: 'Sub-departamento:', label: true }, { w: halfW, text: data.subDepartment }] },
    { cells: [{ w: labelW, text: 'Fecha de Antigüedad (Día | Mes | Año):', label: true }, { w: halfW, text: fmtDate(data.hireDate) }, { w: labelW, text: `Tiempo en la posición actual:  Año: ${data.tenure.years}   Meses: ${data.tenure.months}`, label: true }, { w: halfW, text: '' }] },
    { cells: [{ w: labelW, text: 'Jefe Inmediato:', label: true }, { w: halfW, text: data.manager }, { w: labelW, text: 'Fecha de Evaluación (Día | Mes | Año):', label: true }, { w: halfW, text: fmtDate(data.evaluationDate) }] },
  ];
  rows.forEach((row) => {
    let x = M;
    const heights = row.cells.map((c) => {
      const fontSize = c.label ? 7.5 : 8.5;
      return heightOf(wrap(doc, c.text, c.w, fontSize).length, row.minH ?? 8, fontSize);
    });
    const rowH = Math.max(...heights);
    row.cells.forEach((c) => {
      const fontSize = c.label ? 7.5 : 8.5;
      cell(doc, x, cursor, c.w, c.text, { bg: c.label ? BLUE : GRAY, color: c.label ? [255, 255, 255] : DARK, bold: c.label, fontSize, minH: rowH });
      x += c.w;
    });
    cursor += rowH;
  });
  return cursor;
}

function drawRatingScale(doc: jsPDF, y: number): number {
  let cursor = sectionTitle(doc, y, 'Escala de Calificación- Para el Proceso de Evaluación del desempeño');
  const paragraphs = [
    'Excede Expectativas (10): Consistentemente desempeña y cumple los requerimientos más allá de los estándares, entregando resultados de alta calidad y excelencia.',
    'Cumple Expectativas (8-9): Consistentemente desempeña y cumple los requerimientos, entregando calidad en los resultados.',
    'Desempeño a Mejorar (6-7): No es consistente en el desempeño y cumplimiento de los requerimientos o entrega de resultados, pero demuestra deseo de mejorar su desempeño para cumplir los requerimientos y entregar resultados de calidad.',
    'Debajo de Expectativas (1-5): Falla consistentemente en el desempeño y cumplimiento de los requerimientos y no entrega resultados de calidad.',
  ];
  doc.setFont('helvetica', 'normal');
  doc.setTextColor(...DARK);
  doc.setFontSize(7.5);
  let ty = cursor + 4;
  paragraphs.forEach((paragraph) => {
    const lines = doc.splitTextToSize(paragraph, CW - 6) as string[];
    lines.forEach((line) => {
      doc.text(line, M + 3, ty);
      ty += 3.6;
    });
    ty += 1;
  });
  return ty + 2;
}

function drawGoalBlocks(doc: jsPDF, data: FinalEvaluationPdfData, y: number): number {
  let cursor = sectionTitle(doc, y, 'EVALUACION METAS INDIVIDUALES (Valor 60%)', true);
  const colA = 46;
  const colB = 58;
  const colC = CW - colA - colB;
  const labelsA = ['Calificación Escala Numérica', 'Calificación según el criterio de la escala', 'Comentarios Jefe Inmediato', 'Comentarios del Colaborador'];

  data.goals.forEach((goal) => {
    const h1 = heightOf(wrap(doc, 'Puntaje de la meta ' + goal.number, colB, 8).length, 8, 8);
    const criterion = criterionLabel(goal.score);
    const h2 = heightOf(wrap(doc, criterion, colB, 7.5).length, 8, 7.5);
    const h3 = heightOf(wrap(doc, goal.managerComments, colB, 7.5).length, 14, 7.5);
    const h4 = heightOf(wrap(doc, goal.employeeComments, colB, 7.5).length, 14, 7.5);

    const needed = 8 + h1 + h2 + h3 + h4;
    cursor = ensureSpace(doc, cursor, needed + 10);

    let x = M;
    let ry = cursor;
    labelsA.forEach((label, index) => {
      const h = [h1, h2, h3, h4][index];
      cell(doc, x, ry, colA, label, { bg: BLUE, color: [255, 255, 255], bold: true, fontSize: 7.5, minH: h });
      ry += h;
    });

    x = M + colA;
    ry = cursor;
    const scoreText = goal.score ? `:  ${goal.score}` : '';
    ry += cell(doc, x, ry, colB, `Puntaje de la meta ${goal.number}`, { fontSize: 8, bold: true, minH: h1 });
    const scoreX = x + doc.getTextWidth(`Puntaje de la meta ${goal.number}`) + 4;
    doc.setTextColor(...DARK);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9);
    doc.text(scoreText, scoreX, ry - h1 / 2 + 1.2);
    ry += cell(doc, x, ry, colB, criterion, { fontSize: 7.5, color: [71, 85, 105], minH: h2 });
    ry += cell(doc, x, ry, colB, goal.managerComments, { fontSize: 7.5, minH: h3 });
    ry += cell(doc, x, ry, colB, goal.employeeComments, { fontSize: 7.5, minH: h4 });

    x = M + colA + colB;
    ry = cursor;
    ry += cell(doc, x, ry, colC, `Meta No. ${goal.number}`, { bg: BLUE, color: [255, 255, 255], bold: true, align: 'center', fontSize: 8, minH: 8 });
    ry += cell(doc, x, ry, colC, goal.result ? `Medición y Resultados:\n${goal.result}` : 'Medición y Resultados:', { fontSize: 7.5, minH: h1 + h2 - 8 });
    ry += cell(doc, x, ry, colC, goal.description ? `Descripción de la meta:\n${goal.description}` : 'Descripción de la meta:', { fontSize: 7.5, minH: h3 + h4 });

    cursor += Math.max(h1 + h2 + h3 + h4, 8 + (h1 + h2 - 8) + (h3 + h4));
  });

  cursor = ensureSpace(doc, cursor, 16);
  return totalsRow(doc, cursor, [
    ['Suma de Calificación Evaluación de Metas', String(data.totalGoals)],
    ['Promedio de Calificación Evaluación de Metas', data.averageGoals],
  ]);
}

function drawCompetenciesPage(doc: jsPDF, data: FinalEvaluationPdfData, y: number): number {
  let cursor = sectionTitle(doc, y, 'EVALUACION COMPETENCIAS CONDUCTUALES Y HABILIDADES TECNICAS (40%)', true);
  const colA = 46;
  const colB = 58;
  const colC = CW - colA - colB;
  const labelsA = ['Calificación Escala Numérica', 'Calificación según el criterio de la escala'];

  data.competencies.forEach((competency) => {
    const h1 = heightOf(wrap(doc, `Puntaje de competencia ${competency.number}`, colB, 8).length, 8, 8);
    const criterion = criterionLabel(competency.score);
    const h2 = heightOf(wrap(doc, criterion, colB, 7.5).length, 8, 7.5);
    const descLines = wrap(doc, competency.description ? `Explicación de la competencia conductual/habilidad:\n${competency.description}` : 'Explicación de la competencia conductual/habilidad:', colC, 7.5);
    const hDesc = Math.max(h1 + h2, heightOf(descLines.length, 16, 7.5));

    cursor = ensureSpace(doc, cursor, hDesc + 6);

    let x = M;
    let ry = cursor;
    labelsA.forEach((label, index) => {
      const h = index === 0 ? h1 : h2;
      cell(doc, x, ry, colA, label, { bg: BLUE, color: [255, 255, 255], bold: true, fontSize: 7.5, minH: h });
      ry += h;
    });

    x = M + colA;
    ry = cursor;
    ry += cell(doc, x, ry, colB, `Puntaje de competencia ${competency.number}`, { fontSize: 8, bold: true, minH: h1 });
    ry += cell(doc, x, ry, colB, criterion, { fontSize: 7.5, color: [71, 85, 105], minH: h2 });

    x = M + colA + colB;
    cell(doc, x, cursor, colC, competency.description ? `Competencia Conductual/Habilidad No. ${competency.number} — ${competency.description}` : `Competencia Conductual/Habilidad No. ${competency.number}`, { bg: BLUE, color: [255, 255, 255], fontSize: 7.5, minH: hDesc });

    cursor += hDesc;
  });

  cursor = ensureSpace(doc, cursor, 20);
  cursor = sectionTitle(doc, cursor, 'Comentarios de la sección de Evaluación de Competencias Conductuales y Habilidades Técnicas', true);
  cursor += cell(doc, M, cursor, colA, 'Comentarios Jefe Inmediato', { bg: BLUE, color: [255, 255, 255], bold: true, fontSize: 7.5, minH: Math.max(14, heightOf(wrap(doc, data.competencyManagerComments, colB, 7.5).length, 14, 7.5)) });
  cursor += cell(doc, M + colA, cursor - Math.max(14, heightOf(wrap(doc, data.competencyManagerComments, colB, 7.5).length, 14, 7.5)), CW - colA, data.competencyManagerComments, { fontSize: 7.5, minH: Math.max(14, heightOf(wrap(doc, data.competencyManagerComments, colB, 7.5).length, 14, 7.5)) });
  const hEmp = Math.max(14, heightOf(wrap(doc, data.competencyEmployeeComments, colB, 7.5).length, 14, 7.5));
  cursor += cell(doc, M, cursor, colA, 'Comentarios del Colaborador', { bg: BLUE, color: [255, 255, 255], bold: true, fontSize: 7.5, minH: hEmp });
  cell(doc, M + colA, cursor - hEmp, CW - colA, data.competencyEmployeeComments, { fontSize: 7.5, minH: hEmp });
  cursor += hEmp;

  cursor = ensureSpace(doc, cursor, 16);
  return totalsRow(doc, cursor, [
    ['Suma de Calificación Evaluación de Competencias Conductuales y Habilidades Técnicas', String(data.totalCompetencies)],
    ['Promedio de Calificación evaluación de Competencias Conductuales y Habilidades Técnicas', data.averageCompetencies],
  ]);
}

function drawSummaryPage(doc: jsPDF, data: FinalEvaluationPdfData, y: number): number {
  let cursor = sectionTitle(doc, y, 'RESUMEN FINAL DE DESEMPEÑO', true);
  const labelW = 46;

  const summaryRow = (label: string, value: string) => {
    const h = Math.max(18, heightOf(wrap(doc, value, CW - labelW, 7.5).length, 18, 7.5));
    cursor = ensureSpace(doc, cursor, h);
    cell(doc, M, cursor, labelW, label, { bg: BLUE, color: [255, 255, 255], bold: true, fontSize: 7.5, minH: h });
    cell(doc, M + labelW, cursor, CW - labelW, value, { fontSize: 7.5, minH: h });
    cursor += h;
  };
  summaryRow('Resumen del desempeño por parte del colaborador', data.employeeSummary);
  summaryRow('Resumen del desempeño por parte del Jefe', data.managerSummary);

  cursor = ensureSpace(doc, cursor, 20);
  cursor = totalsRow(doc, cursor, [
    ['Promedio de calificación evaluación de metas x Ponderación (60%)', (Number(data.averageGoals) * 0.6).toFixed(1)],
    ['Promedio de competencias x Ponderación (40%)', (Number(data.averageCompetencies) * 0.4).toFixed(1)],
  ]);
  cursor = totalsRow(doc, cursor, [
    ['Promedio de desempeño total', data.finalScore],
    ['Criterio de la escala de cumplimiento', criterionLabel(data.finalScore)],
  ]);

  cursor = ensureSpace(doc, cursor, 30);
  cursor = sectionTitle(doc, cursor, 'PLAN DE DESARROLLO (Enfóquese en 2 o 3 necesidades de desarrollo)');
  const leftW = 52;
  const rightW = CW - leftW;
  const leftLabels = ['Necesidad de Desarrollo (Habilidad/Conocimiento/Conducta)', '¿Cómo abordará su Desarrollo?', 'Periodo de Tiempo', '¿Cómo va a dar seguimiento a sus avances?'];

  data.developmentPlans.forEach((plan) => {
    const hNeed = Math.max(14, heightOf(wrap(doc, plan.need, rightW, 7.5).length, 14, 7.5));
    const hAction = Math.max(8, heightOf(wrap(doc, plan.action, rightW, 7.5).length, 8, 7.5));
    const hPeriod = Math.max(8, heightOf(wrap(doc, plan.period, rightW, 7.5).length, 8, 7.5));
    const hFollow = Math.max(8, heightOf(wrap(doc, plan.followup, rightW, 7.5).length, 8, 7.5));
    const heights = [hNeed, hAction, hPeriod, hFollow];
    cursor = ensureSpace(doc, cursor, heights.reduce((a, b) => a + b, 0));

    let ry = cursor;
    leftLabels.forEach((label, index) => {
      cell(doc, M, ry, leftW, label, { bg: index === 0 ? BLUE : GRAY, color: index === 0 ? [255, 255, 255] : DARK, bold: index === 0, fontSize: 7, minH: heights[index] });
      ry += heights[index];
    });
    const values = [`${plan.number}. ${plan.need}`, plan.action, plan.period, plan.followup];
    ry = cursor;
    values.forEach((value, index) => {
      cell(doc, M + leftW, ry, rightW, value, { fontSize: 7.5, minH: heights[index] });
      ry += heights[index];
    });
    cursor += heights.reduce((a, b) => a + b, 0);
  });

  const signRow = (label: string, name: string, date: string) => {
    cursor = ensureSpace(doc, cursor, 10);
    const nameW = CW - labelW - 24 - 30;
    const h = Math.max(10, heightOf(wrap(doc, name, nameW, 8).length, 10, 8));
    let x = M;
    x += cell(doc, x, cursor, labelW, label, { bg: BLUE, color: [255, 255, 255], bold: true, fontSize: 7.5, minH: h });
    x += cell(doc, x, cursor, nameW, name, { fontSize: 8, minH: h });
    x += cell(doc, x, cursor, 24, 'Fecha', { bg: BLUE, color: [255, 255, 255], bold: true, align: 'center', fontSize: 7.5, minH: h });
    cell(doc, x, cursor, 30, fmtDate(date), { fontSize: 8, minH: h });
    cursor += h;
  };
  signRow('Firma del Jefe Inmediato', data.signatures.manager, data.signatures.managerDate);
  signRow('Firma del Colaborador', data.signatures.employee, data.signatures.employeeDate);
  signRow('Firma de Recursos Humanos', data.signatures.hr, data.signatures.hrDate);
  return cursor;
}

export async function generateFinalEvaluationPdf(data: FinalEvaluationPdfData, fileName: string): Promise<Blob> {
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'letter' });
  const logo = await loadLogo();

  let y = drawHeader(doc, data, logo);
  y = drawInfoSection(doc, data, y);
  y = drawRatingScale(doc, y);
  y = drawGoalBlocks(doc, data, y);
  doc.addPage();

  y = drawCompetenciesPage(doc, data, M);
  doc.addPage();

  y = drawSummaryPage(doc, data, M);

  return doc.output('blob');
}
