export type EntryCategory = 'conflict' | 'ruler' | 'battle' | 'document';

export type IconName =
  | 'crown'
  | 'sword'
  | 'scroll'
  | 'scale'
  | 'fortress'
  | 'crescent'
  | 'book'
  | 'compass'
  | 'shield'
  | 'quill'
  | 'flame'
  | 'landmark';

export interface NarrativeSection {
  heading: string;
  paragraphs: string[];
}

export interface FairnessScale {
  achievements: string[];
  criticisms: string[];
  verdict: string;
}

export interface EvidenceBox {
  title: string;
  points: string[];
}

export interface HistoricalQuote {
  text: string;
  attribution: string;
}

export interface EncyclopediaEntry {
  id: string;
  chapterId: string;
  branchId: string;
  category: EntryCategory;
  icon: IconName;
  title: string;
  subtitle: string;
  era: string;
  hijriDate: string;
  gregorianDate: string;
  location: string;
  summary: string;
  keyFigures: string[];
  sections: NarrativeSection[];
  evidenceBox: EvidenceBox;
  fairnessScale: FairnessScale;
  primarySources: string[];
  quote: HistoricalQuote;
  relatedIds?: string[];
}

export interface Branch {
  id: string;
  chapterId: string;
  title: string;
  subtitle: string;
  icon: IconName;
  period: string;
}

export interface Chapter {
  id: string;
  number: number;
  title: string;
  shortTitle: string;
  subtitle: string;
  icon: IconName;
  accentColor: string;
  branches: Branch[];
}

export type ThemeMode = 'heritage' | 'sepia' | 'night';

export interface ReaderSettings {
  theme: ThemeMode;
  fontSize: number; // 16 - 26
  lineHeight: number; // 1.7 - 2.3
  speechRate: number; // 0.75 - 1.75
  narratorProfileId?: string;
  preferredVoiceName?: string;
}

export interface ReadingProgress {
  lastEntryId: string;
  lastParagraphIndex: number;
  updatedAt: number;
  readEntryIds: string[];
  bookmarkedIds: string[];
}
