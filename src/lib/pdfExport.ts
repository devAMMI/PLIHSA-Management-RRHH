import jsPDF from 'jspdf';
import html2canvas from 'html2canvas';
import { supabase } from './supabase';
import { formatDateForDisplay } from './timezone';

export async function generatePDF(elementId: string, fileName: string): Promise<Blob | null> {
  try {
    const element = document.getElementById(elementId);
    if (!element) {
      console.error('Element not found:', elementId);
      return null;
    }

    const pageElements = Array.from(element.querySelectorAll<HTMLElement>('[data-pdf-page]'));
    const pdf = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'letter' });
    const renderedPages = pageElements.length > 0
      ? await renderExplicitPages(element, pageElements)
      : [await renderLegacyPage(element, elementId)];

    renderedPages.forEach((canvas, index) => {
      if (!canvas || canvas.width === 0 || canvas.height === 0) {
        console.error('Skipping empty canvas for page', index);
        return;
      }
      if (index > 0) pdf.addPage();
      const margin = 10; // mm, margen blanco estándar
      const pageWidth = pdf.internal.pageSize.getWidth() - margin * 2;
      const pageHeight = pdf.internal.pageSize.getHeight() - margin * 2;
      const scale = Math.min(pageWidth / canvas.width, pageHeight / canvas.height);
      const imageWidth = canvas.width * scale;
      const imageHeight = canvas.height * scale;
      const x = margin + (pageWidth - imageWidth) / 2;
      const y = margin + (pageHeight - imageHeight) / 2;
      try {
        pdf.addImage(canvas, 'PNG', x, y, imageWidth, imageHeight);
      } catch {
        pdf.addImage(canvas.toDataURL('image/png'), 'PNG', x, y, imageWidth, imageHeight);
      }
    });

    return pdf.output('blob');
  } catch (error) {
    console.error('Error generating PDF:', error);
    return null;
  }
}

interface ExpandedField {
  textarea: HTMLTextAreaElement;
  height: string;
}

interface WrappedInput {
  input: HTMLInputElement;
  wrapper: HTMLDivElement;
  display: string;
}

interface ReplacedSelect {
  select: HTMLSelectElement;
  wrapper: HTMLDivElement;
  display: string;
}

function expandFieldsForCapture(root: HTMLElement): { expanded: ExpandedField[]; wrapped: WrappedInput[]; replacedSelects: ReplacedSelect[] } {
  const expanded: ExpandedField[] = [];
  const wrapped: WrappedInput[] = [];
  const replacedSelects: ReplacedSelect[] = [];

  root.querySelectorAll<HTMLTextAreaElement>('textarea').forEach((textarea) => {
    expanded.push({ textarea, height: textarea.style.height });
    textarea.style.height = 'auto';
    textarea.style.height = `${textarea.scrollHeight}px`;
    textarea.style.overflow = 'visible';
  });

  root.querySelectorAll<HTMLInputElement>('[data-pdf-header-info] input').forEach((input) => {
    const computed = window.getComputedStyle(input);
    const replacement = document.createElement('div');
    replacement.textContent = input.type === 'date' && input.value
      ? input.value.split('-').reverse().join('/')
      : input.value;
    replacement.className = input.className;
    replacement.style.cssText = input.style.cssText;
    replacement.style.boxSizing = 'border-box';
    replacement.style.display = 'flex';
    replacement.style.alignItems = 'center';
    replacement.style.width = '100%';
    replacement.style.minHeight = `${Math.max(input.getBoundingClientRect().height, 36)}px`;
    replacement.style.height = 'auto';
    replacement.style.whiteSpace = 'normal';
    replacement.style.overflow = 'visible';
    replacement.style.wordBreak = 'break-word';
    replacement.style.padding = computed.padding;
    replacement.style.font = computed.font;
    replacement.style.lineHeight = computed.lineHeight;
    replacement.style.color = computed.color;
    replacement.style.backgroundColor = computed.backgroundColor;
    input.parentElement?.insertBefore(replacement, input);
    wrapped.push({ input, wrapper: replacement, display: input.style.display });
    input.style.display = 'none';
  });

  root.querySelectorAll<HTMLSelectElement>('select').forEach((select) => {
    const computed = window.getComputedStyle(select);
    const value = select.selectedOptions[0]?.textContent || '';
    const replacement = document.createElement('div');
    replacement.textContent = value ? `: ${value}` : '';
    replacement.style.cssText = select.style.cssText;
    replacement.style.display = 'inline';
    replacement.style.font = computed.font;
    replacement.style.color = '#111827';
    replacement.style.fontWeight = '700';
    select.parentElement?.insertBefore(replacement, select);
    replacedSelects.push({ select, wrapper: replacement, display: select.style.display });
    select.style.display = 'none';
  });

  return { expanded, wrapped, replacedSelects };
}

function restoreFields({ expanded, wrapped, replacedSelects }: { expanded: ExpandedField[]; wrapped: WrappedInput[]; replacedSelects: ReplacedSelect[] }) {
  expanded.forEach(({ textarea, height }) => {
    textarea.style.height = height;
    textarea.style.overflow = '';
  });
  wrapped.forEach(({ input, wrapper, display }) => {
    input.style.display = display;
    wrapper.remove();
  });
  replacedSelects.forEach(({ select, wrapper, display }) => {
    select.style.display = display;
    wrapper.remove();
  });
}

async function renderExplicitPages(element: HTMLElement, pages: HTMLElement[]): Promise<HTMLCanvasElement[]> {
  const originalRootStyle = { display: element.style.display, width: element.style.width, maxWidth: element.style.maxWidth, margin: element.style.margin };
  const ignoredElements = Array.from(element.querySelectorAll<HTMLElement>('[data-html2canvas-ignore="true"]'));
  const originalPageStyles = pages.map((page) => ({ page, display: page.style.display, width: page.style.width }));
  const headerInputs = Array.from(element.querySelectorAll<HTMLInputElement>('[data-pdf-header-info] input'));
  const originalHeaderInputStyles = headerInputs.map((input) => ({ input, minHeight: input.style.minHeight, lineHeight: input.style.lineHeight, padding: input.style.padding }));
  const logoImages = Array.from(element.querySelectorAll<HTMLImageElement>('[data-pdf-page="1"] img'));
  element.style.display = 'block';
  element.style.width = `${element.clientWidth}px`;
  element.style.maxWidth = 'none';
  element.style.margin = '0';
  ignoredElements.forEach((item) => { item.style.display = 'none'; });
  pages.forEach((page) => { page.style.display = 'block'; page.style.width = '100%'; });
  headerInputs.forEach((input) => { input.style.minHeight = '36px'; input.style.lineHeight = '20px'; input.style.padding = '8px 12px'; });
  logoImages.forEach((image) => { image.style.opacity = '1'; image.style.visibility = 'visible'; });

  const expandedFields = expandFieldsForCapture(element);

  try {
    const canvases: HTMLCanvasElement[] = [];
    for (const page of pages) {
      await waitForImages(page);
      canvases.push(await html2canvas(page, { scale: 2, useCORS: true, logging: false, backgroundColor: '#ffffff' }));
    }
    return canvases;
  } finally {
    restoreFields(expandedFields);
    element.style.display = originalRootStyle.display;
    element.style.width = originalRootStyle.width;
    element.style.maxWidth = originalRootStyle.maxWidth;
    element.style.margin = originalRootStyle.margin;
    ignoredElements.forEach((item) => { item.style.display = ''; });
    originalPageStyles.forEach(({ page, display, width }) => { page.style.display = display; page.style.width = width; });
    originalHeaderInputStyles.forEach(({ input, minHeight, lineHeight, padding }) => { input.style.minHeight = minHeight; input.style.lineHeight = lineHeight; input.style.padding = padding; });
  }
}

async function waitForImages(element: HTMLElement): Promise<void> {
  const images = Array.from(element.querySelectorAll<HTMLImageElement>('img'));
  await Promise.all(images.map((image) => image.complete ? Promise.resolve() : new Promise<void>((resolve) => {
    image.addEventListener('load', () => resolve(), { once: true });
    image.addEventListener('error', () => resolve(), { once: true });
  })));
}

async function renderLegacyPage(element: HTMLElement, elementId: string): Promise<HTMLCanvasElement> {
  return html2canvas(element, {
    scale: 2,
    useCORS: true,
    logging: false,
    backgroundColor: '#ffffff',
    onclone: (clonedDocument) => {
      const clonedElement = clonedDocument.getElementById(elementId);
      if (!clonedElement) return;
      clonedElement.querySelectorAll('[data-html2canvas-ignore="true"]').forEach((node) => node.remove());
      clonedElement.style.display = 'block';
      clonedElement.style.width = `${element.clientWidth}px`;
      clonedElement.style.maxWidth = 'none';
      clonedElement.style.margin = '0';
    },
  });
}

export async function saveFormExport(
  formId: string,
  userId: string,
  fileName: string,
  fileType: 'pdf',
  blob: Blob
): Promise<{ success: boolean; error?: string }> {
  try {
    const filePath = `${userId}/${formId}/${fileName}`;

    const { error: uploadError } = await supabase.storage
      .from('evaluation-exports')
      .upload(filePath, blob, {
        contentType: 'application/pdf',
        upsert: true
      });

    if (uploadError) {
      console.error('Upload error:', uploadError);
      return { success: false, error: uploadError.message };
    }

    const { error: insertError } = await supabase
      .from('form_exports')
      .insert({
        form_id: formId,
        user_id: userId,
        file_name: fileName,
        file_path: filePath,
        file_type: fileType,
        file_size: blob.size,
        exported_at: new Date().toISOString()
      });

    if (insertError) {
      console.error('Insert error:', insertError);
      return { success: false, error: insertError.message };
    }

    return { success: true };
  } catch (error) {
    console.error('Error saving form export:', error);
    return { success: false, error: String(error) };
  }
}

export function downloadBlob(blob: Blob, fileName: string) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = fileName;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
