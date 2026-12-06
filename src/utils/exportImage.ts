import { jsPDF } from 'jspdf';

export type ExportFormat = 'svg' | 'png' | 'jpg' | 'pdf';

export function sanitizeFilenameBase(filenameBase: string): string {
  return (
    filenameBase
      .toLowerCase()
      .replace(/[^a-z0-9-_]+/g, '-')
      .replace(/^-|-$/g, '') || 'artify-design'
  );
}

export function triggerBlobDownload(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
  setTimeout(() => URL.revokeObjectURL(url), 1500);
}

async function blobToImageElement(blob: Blob): Promise<HTMLImageElement> {
  const url = URL.createObjectURL(blob);
  try {
    return await new Promise<HTMLImageElement>((resolve, reject) => {
      const img = new Image();
      img.onload = () => resolve(img);
      img.onerror = () => reject(new Error('Failed to decode artwork image.'));
      img.src = url;
    });
  } finally {
    setTimeout(() => URL.revokeObjectURL(url), 5000);
  }
}

export async function exportCanvasAsFormat(
  canvas: HTMLCanvasElement,
  filenameBase: string,
  format: ExportFormat
): Promise<void> {
  const safeBase = sanitizeFilenameBase(filenameBase);

  if (format === 'svg') {
    const dataUrl = canvas.toDataURL('image/png', 1.0);
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${canvas.width} ${canvas.height}" width="${canvas.width}" height="${canvas.height}"><image href="${dataUrl}" width="${canvas.width}" height="${canvas.height}" /></svg>`;
    const blob = new Blob([svg], { type: 'image/svg+xml;charset=utf-8' });
    triggerBlobDownload(blob, `${safeBase}.svg`);
    return;
  }

  if (format === 'png') {
    const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/png', 1.0));
    if (!blob) throw new Error('PNG export failed.');
    triggerBlobDownload(blob, `${safeBase}.png`);
    return;
  }

  if (format === 'jpg') {
    const jpgCanvas = document.createElement('canvas');
    jpgCanvas.width = canvas.width;
    jpgCanvas.height = canvas.height;
    const ctx = jpgCanvas.getContext('2d');
    if (!ctx) throw new Error('Canvas context unavailable.');
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, jpgCanvas.width, jpgCanvas.height);
    ctx.drawImage(canvas, 0, 0);
    const blob = await new Promise<Blob | null>((resolve) => jpgCanvas.toBlob(resolve, 'image/jpeg', 0.94));
    if (!blob) throw new Error('JPG export failed.');
    triggerBlobDownload(blob, `${safeBase}.jpg`);
    return;
  }

  // PDF Export via jsPDF
  const orientation = canvas.width >= canvas.height ? 'landscape' : 'portrait';
  const pdf = new jsPDF({
    orientation,
    unit: 'px',
    format: [canvas.width, canvas.height],
  });
  const dataUrl = canvas.toDataURL('image/png', 1.0);
  pdf.addImage(dataUrl, 'PNG', 0, 0, canvas.width, canvas.height);
  pdf.save(`${safeBase}.pdf`);
}

export async function exportSvgStringAsFormat(
  svgString: string,
  filenameBase: string,
  format: ExportFormat,
  targetSize = 1440
): Promise<void> {
  const safeBase = sanitizeFilenameBase(filenameBase);
  const svgBlob = new Blob([svgString], { type: 'image/svg+xml;charset=utf-8' });

  if (format === 'svg') {
    triggerBlobDownload(svgBlob, `${safeBase}.svg`);
    return;
  }

  const img = await blobToImageElement(svgBlob);
  const canvas = document.createElement('canvas');
  canvas.width = targetSize;
  canvas.height = targetSize;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas rendering context unavailable.');

  ctx.clearRect(0, 0, targetSize, targetSize);
  ctx.drawImage(img, 0, 0, targetSize, targetSize);
  await exportCanvasAsFormat(canvas, safeBase, format);
}

export async function downloadProtectedAsset(
  endpointUrl: string,
  filenameBase: string,
  format: ExportFormat,
  authToken?: string | null
): Promise<void> {
  const headers: Record<string, string> = {};
  if (authToken) {
    headers.Authorization = `Bearer ${authToken}`;
  }

  const res = await fetch(endpointUrl, { headers });
  if (!res.ok) {
    let msg = 'Download could not be authorized.';
    try {
      const json = await res.json();
      if (json?.message) msg = json.message;
    } catch {
      // ignore non-json error
    }
    throw new Error(msg);
  }

  const rawBlob = await res.blob();
  const safeBase = sanitizeFilenameBase(filenameBase);

  if (format === 'svg' && rawBlob.type.includes('svg')) {
    triggerBlobDownload(rawBlob, `${safeBase}.svg`);
    return;
  }

  const img = await blobToImageElement(rawBlob);

  const targetWidth = Math.max(img.naturalWidth || 1200, 1200);
  const ratio = (img.naturalHeight || 900) / (img.naturalWidth || 1200);
  const targetHeight = Math.round(targetWidth * ratio);

  const canvas = document.createElement('canvas');
  canvas.width = targetWidth;
  canvas.height = targetHeight;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas rendering context unavailable.');

  ctx.drawImage(img, 0, 0, targetWidth, targetHeight);
  await exportCanvasAsFormat(canvas, filenameBase, format);
}
