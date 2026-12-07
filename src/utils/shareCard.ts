import { EncyclopediaEntry } from '../types/encyclopedia';

function wrapRtlText(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number
): string[] {
  const words = text.split(/\s+/);
  const lines: string[] = [];
  let current = '';

  for (const word of words) {
    const test = current ? `${current} ${word}` : word;
    if (ctx.measureText(test).width > maxWidth && current) {
      lines.push(current);
      current = word;
    } else {
      current = test;
    }
  }
  if (current) lines.push(current);
  return lines;
}

export async function generateShareCardDataUrl(entry: EncyclopediaEntry): Promise<string> {
  const width = 1080;
  const height = 1080;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas not supported');

  // Background — Heritage Parchment
  ctx.fillStyle = '#FAF6EE';
  ctx.fillRect(0, 0, width, height);

  // Top emerald header bar
  ctx.fillStyle = '#065F46';
  ctx.fillRect(0, 0, width, 150);

  // Outer golden double frame
  ctx.strokeStyle = '#C89D3C';
  ctx.lineWidth = 4;
  ctx.strokeRect(36, 36, width - 72, height - 72);
  ctx.lineWidth = 1.5;
  ctx.strokeRect(48, 48, width - 96, height - 96);

  // Header title
  ctx.direction = 'rtl';
  ctx.textAlign = 'center';
  ctx.fillStyle = '#FFFFFF';
  ctx.font = 'bold 34px Cairo, Tajawal, sans-serif';
  ctx.fillText('موسوعة آفاق التاريخ: الخلافات، الملوك، والأيوبيون', width / 2, 102);

  // Era badge
  ctx.fillStyle = '#B45309';
  ctx.font = 'bold 26px Cairo, Tajawal, sans-serif';
  ctx.fillText(`${entry.era}  •  ${entry.hijriDate} (${entry.gregorianDate})`, width / 2, 220);

  // Entry Title
  ctx.fillStyle = '#0F172A';
  ctx.font = 'bold 42px Cairo, Tajawal, sans-serif';
  const titleLines = wrapRtlText(ctx, entry.title, width - 170);
  let y = 290;
  for (const line of titleLines.slice(0, 2)) {
    ctx.fillText(line, width / 2, y);
    y += 58;
  }

  // Divider
  ctx.strokeStyle = '#C89D3C';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(width / 2 - 140, y + 10);
  ctx.lineTo(width / 2 + 140, y + 10);
  ctx.stroke();

  // Quote card box
  const boxTop = y + 48;
  const boxHeight = 360;
  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(88, boxTop, width - 176, boxHeight);
  ctx.strokeStyle = '#C89D3C';
  ctx.lineWidth = 2;
  ctx.strokeRect(88, boxTop, width - 176, boxHeight);

  // Quote text
  ctx.fillStyle = '#065F46';
  ctx.font = 'bold 36px Amiri, Georgia, serif';
  const quoteLines = wrapRtlText(ctx, entry.quote.text, width - 250);
  let qy = boxTop + 95;
  for (const line of quoteLines.slice(0, 4)) {
    ctx.fillText(line, width / 2, qy);
    qy += 56;
  }

  // Attribution
  ctx.fillStyle = '#475569';
  ctx.font = '24px Cairo, Tajawal, sans-serif';
  const attrLines = wrapRtlText(ctx, `— ${entry.quote.attribution}`, width - 240);
  ctx.fillText(attrLines[0] || '', width / 2, boxTop + boxHeight - 36);

  // Source footer
  ctx.fillStyle = '#1E3A8A';
  ctx.font = 'bold 24px Cairo, Tajawal, sans-serif';
  ctx.fillText(`المصدر: ${entry.primarySources[0] || 'المصادر التاريخية المعتبرة'}`, width / 2, 920);

  ctx.fillStyle = '#64748B';
  ctx.font = '22px Cairo, Tajawal, sans-serif';
  ctx.fillText('abuelkher3344-del.github.io/horizons-of-history', width / 2, 980);

  return canvas.toDataURL('image/png');
}

export async function shareOrDownloadCard(entry: EncyclopediaEntry): Promise<'shared' | 'downloaded'> {
  const dataUrl = await generateShareCardDataUrl(entry);
  const res = await fetch(dataUrl);
  const blob = await res.blob();
  const fileName = `horizons-${entry.id}.png`;
  const file = new File([blob], fileName, { type: 'image/png' });

  if (navigator.canShare && navigator.canShare({ files: [file] })) {
    await navigator.share({
      title: entry.title,
      text: `${entry.title}\n${entry.quote.text}`,
      files: [file],
    });
    return 'shared';
  }

  const a = document.createElement('a');
  a.href = dataUrl;
  a.download = fileName;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  return 'downloaded';
}
