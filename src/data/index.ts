import { CHAPTERS } from './chapters';
import { CHAPTER1_ENTRIES } from './chapter1';
import { CHAPTER2_UMAYYAD_ENTRIES } from './chapter2Umayyad';
import { CHAPTER2_ABBASID_ENTRIES } from './chapter2Abbasid';
import { CHAPTER2_AYYUBID_ENTRIES } from './chapter2Ayyubid';
import { CHAPTER3_ENTRIES } from './chapter3';
import { CHAPTER4_ENTRIES } from './chapter4';
import { EncyclopediaEntry, EntryCategory } from '../types/encyclopedia';

export { CHAPTERS };

export const ALL_ENTRIES: EncyclopediaEntry[] = [
  ...CHAPTER1_ENTRIES,
  ...CHAPTER2_UMAYYAD_ENTRIES,
  ...CHAPTER2_ABBASID_ENTRIES,
  ...CHAPTER2_AYYUBID_ENTRIES,
  ...CHAPTER3_ENTRIES,
  ...CHAPTER4_ENTRIES,
];

export const ENTRY_MAP: Record<string, EncyclopediaEntry> = Object.fromEntries(
  ALL_ENTRIES.map((entry) => [entry.id, entry])
);

export function getEntriesByChapter(chapterId: string): EncyclopediaEntry[] {
  return ALL_ENTRIES.filter((e) => e.chapterId === chapterId);
}

export function getEntriesByBranch(branchId: string): EncyclopediaEntry[] {
  return ALL_ENTRIES.filter((e) => e.branchId === branchId);
}

export function getAdjacentEntries(entryId: string): {
  prev: EncyclopediaEntry | null;
  next: EncyclopediaEntry | null;
} {
  const index = ALL_ENTRIES.findIndex((e) => e.id === entryId);
  if (index === -1) return { prev: null, next: null };
  return {
    prev: index > 0 ? ALL_ENTRIES[index - 1] : null,
    next: index < ALL_ENTRIES.length - 1 ? ALL_ENTRIES[index + 1] : null,
  };
}

export const CATEGORY_LABELS: Record<EntryCategory, string> = {
  conflict: 'خلاف وفتنة',
  ruler: 'سيرة حاكم',
  battle: 'معركة وفتح',
  document: 'وثيقة وميثاق',
};

function normalizeArabic(text: string): string {
  return text
    .toLowerCase()
    .replace(/[\u064B-\u065F\u0670]/g, '')
    .replace(/[أإآ]/g, 'ا')
    .replace(/ة/g, 'ه')
    .replace(/ى/g, 'ي')
    .trim();
}

export interface SearchResult {
  entry: EncyclopediaEntry;
  matchSnippet: string;
  score: number;
}

export function searchEncyclopedia(
  query: string,
  categoryFilter: EntryCategory | 'all' = 'all'
): SearchResult[] {
  const clean = normalizeArabic(query);
  if (!clean) return [];

  const tokens = clean.split(/\s+/).filter(Boolean);
  const results: SearchResult[] = [];

  for (const entry of ALL_ENTRIES) {
    if (categoryFilter !== 'all' && entry.category !== categoryFilter) continue;

    const titleNorm = normalizeArabic(entry.title);
    const subtitleNorm = normalizeArabic(entry.subtitle);
    const eraNorm = normalizeArabic(`${entry.era} ${entry.hijriDate} ${entry.gregorianDate} ${entry.location}`);
    const figuresNorm = normalizeArabic(entry.keyFigures.join(' '));
    const summaryNorm = normalizeArabic(entry.summary);
    const bodyText = entry.sections.map((s) => `${s.heading} ${s.paragraphs.join(' ')}`).join(' ');
    const bodyNorm = normalizeArabic(bodyText);
    const sourcesNorm = normalizeArabic(
      `${entry.evidenceBox.points.join(' ')} ${entry.primarySources.join(' ')} ${entry.quote.text}`
    );

    let score = 0;
    let allMatched = true;

    for (const token of tokens) {
      let tokenHit = false;
      if (titleNorm.includes(token)) {
        score += 12;
        tokenHit = true;
      }
      if (figuresNorm.includes(token)) {
        score += 9;
        tokenHit = true;
      }
      if (subtitleNorm.includes(token) || eraNorm.includes(token)) {
        score += 6;
        tokenHit = true;
      }
      if (summaryNorm.includes(token)) {
        score += 5;
        tokenHit = true;
      }
      if (bodyNorm.includes(token) || sourcesNorm.includes(token)) {
        score += 2;
        tokenHit = true;
      }
      if (!tokenHit) {
        allMatched = false;
        break;
      }
    }

    if (allMatched && score > 0) {
      results.push({
        entry,
        matchSnippet: entry.summary,
        score,
      });
    }
  }

  return results.sort((a, b) => b.score - a.score);
}
