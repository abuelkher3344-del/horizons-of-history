import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { EncyclopediaEntry, ReaderSettings } from '../types/encyclopedia';
import {
  ALL_ENTRIES,
  CATEGORY_LABELS,
  CHAPTERS,
  ENTRY_MAP,
  getAdjacentEntries,
  getEntriesByChapter,
} from '../data';
import { useSpeechReader } from '../hooks/useSpeechReader';
import { shareOrDownloadCard } from '../utils/shareCard';
import { AudioPlayerBar } from './AudioPlayerBar';
import { TopicIcon, UiIcon } from './Icons';

export type ReadingFlowMode = 'single' | 'chapter' | 'saga';

interface ArticleViewProps {
  entry: EncyclopediaEntry;
  settings: ReaderSettings;
  flowMode: ReadingFlowMode;
  onChangeFlowMode: (mode: ReadingFlowMode) => void;
  bookmarkedIds: string[];
  onToggleBookmark: (id: string) => void;
  onSelectEntry: (id: string) => void;
  onVisibleEntryChange: (id: string) => void;
  onUpdateSettings: (patch: Partial<ReaderSettings>) => void;
  onSaveParagraphPosition: (entryId: string, paragraphIndex: number) => void;
}

interface ParagraphMeta {
  entryId: string;
  entryTitle: string;
  localIdx: number;
  sectionIdx: number;
}

export const ArticleView: React.FC<ArticleViewProps> = ({
  entry,
  settings,
  flowMode,
  onChangeFlowMode,
  bookmarkedIds,
  onToggleBookmark,
  onSelectEntry,
  onVisibleEntryChange,
  onUpdateSettings,
  onSaveParagraphPosition,
}) => {
  const scrollRef = useRef<HTMLDivElement | null>(null);
  const paraRefs = useRef<Record<number, HTMLParagraphElement | null>>({});
  const entryRefs = useRef<Record<string, HTMLElement | null>>({});
  const sectionRefs = useRef<Record<string, HTMLElement | null>>({});
  const suppressScrollJumpRef = useRef(false);
  const pendingAutoPlayRef = useRef(false);

  const [shareStatus, setShareStatus] = useState<{ entryId: string; msg: string } | null>(null);
  const [activeSectionKey, setActiveSectionKey] = useState<string>('sec-0');
  const [showTypographyBar, setShowTypographyBar] = useState(false);

  const activeChapter = useMemo(
    () => CHAPTERS.find((c) => c.id === entry.chapterId) || CHAPTERS[0],
    [entry.chapterId]
  );

  const displayedEntries = useMemo(() => {
    if (flowMode === 'single') return [entry];
    if (flowMode === 'chapter') return getEntriesByChapter(entry.chapterId);
    return ALL_ENTRIES;
  }, [flowMode, entry]);

  const { flatParagraphs, paragraphMeta, entryBlocks, entryStartParaIdx } = useMemo(() => {
    const texts: string[] = [];
    const metas: ParagraphMeta[] = [];
    const startMap: Record<string, number> = {};

    const blocks = displayedEntries.map((item) => {
      startMap[item.id] = texts.length;
      let localCounter = 0;
      const sections = item.sections.map((sec, sIdx) => {
        const paraItems = sec.paragraphs.map((p) => {
          const globalIdx = texts.length;
          texts.push(p);
          metas.push({
            entryId: item.id,
            entryTitle: item.title,
            localIdx: localCounter,
            sectionIdx: sIdx,
          });
          localCounter += 1;
          return { text: p, globalIdx };
        });
        return { heading: sec.heading, items: paraItems };
      });
      return { item, sections };
    });

    return {
      flatParagraphs: texts,
      paragraphMeta: metas,
      entryBlocks: blocks,
      entryStartParaIdx: startMap,
    };
  }, [displayedEntries]);

  const scopeKey = useMemo(() => {
    if (flowMode === 'single') return `single-${entry.id}`;
    if (flowMode === 'chapter') return `chapter-${entry.chapterId}`;
    return 'saga-all';
  }, [flowMode, entry.id, entry.chapterId]);

  const { prev, next } = useMemo(() => getAdjacentEntries(entry.id), [entry.id]);

  const nextChapter = useMemo(() => {
    const idx = CHAPTERS.findIndex((c) => c.id === entry.chapterId);
    if (idx === -1 || idx >= CHAPTERS.length - 1) return null;
    const ch = CHAPTERS[idx + 1];
    const chEntries = getEntriesByChapter(ch.id);
    return chEntries.length > 0 ? { chapter: ch, firstEntry: chEntries[0] } : null;
  }, [entry.chapterId]);

  const handleParagraphChange = useCallback(
    (globalIdx: number) => {
      const meta = paragraphMeta[globalIdx];
      if (meta) {
        onSaveParagraphPosition(meta.entryId, meta.localIdx);
        if (meta.entryId !== entry.id) {
          suppressScrollJumpRef.current = true;
          onVisibleEntryChange(meta.entryId);
        }
        setActiveSectionKey(`sec-${meta.sectionIdx}`);
      }
      const el = paraRefs.current[globalIdx];
      if (el) {
        el.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }
    },
    [paragraphMeta, entry.id, onSaveParagraphPosition, onVisibleEntryChange]
  );

  const handleCompleteAll = useCallback(() => {
    if (flowMode === 'single' && next) {
      pendingAutoPlayRef.current = true;
      onSelectEntry(next.id);
    } else if (flowMode === 'chapter' && nextChapter) {
      pendingAutoPlayRef.current = true;
      onSelectEntry(nextChapter.firstEntry.id);
    }
  }, [flowMode, next, nextChapter, onSelectEntry]);

  const {
    state: speech,
    speakFrom,
    restart,
    togglePlayPause,
    stop,
    changeRate,
    selectProfile,
    selectVoice,
    setSleepTimer,
  } = useSpeechReader({
    paragraphs: flatParagraphs,
    initialRate: settings.speechRate,
    initialProfileId: settings.narratorProfileId,
    initialVoiceName: settings.preferredVoiceName,
    scopeKey,
    onParagraphChange: handleParagraphChange,
    onCompleteAll: handleCompleteAll,
  });

  // Auto-start narration when seamlessly advancing to next entry/chapter
  useEffect(() => {
    if (pendingAutoPlayRef.current) {
      pendingAutoPlayRef.current = false;
      const t = window.setTimeout(() => {
        speakFrom(0, 0);
      }, 160);
      return () => window.clearTimeout(t);
    }
  }, [scopeKey, speakFrom]);

  // Scroll cleanly to selected entry when navigating programmatically
  useEffect(() => {
    if (suppressScrollJumpRef.current) {
      suppressScrollJumpRef.current = false;
      return;
    }

    if (flowMode === 'single') {
      if (scrollRef.current) {
        scrollRef.current.scrollTo({ top: 0, behavior: 'auto' });
      }
      setActiveSectionKey('sec-0');
    } else {
      const targetEl = entryRefs.current[entry.id];
      if (targetEl) {
        targetEl.scrollIntoView({ behavior: 'auto', block: 'start' });
      }
    }
    setShareStatus(null);
  }, [entry.id, flowMode]);

  // Track currently visible entry in continuous modes via IntersectionObserver
  useEffect(() => {
    if (flowMode === 'single' || !scrollRef.current) return;
    const root = scrollRef.current;

    const observer = new IntersectionObserver(
      (entries) => {
        const visible = entries
          .filter((e) => e.isIntersecting)
          .sort((a, b) => Math.abs(a.boundingClientRect.top) - Math.abs(b.boundingClientRect.top));

        if (visible.length > 0) {
          const id = visible[0].target.getAttribute('data-entry-id');
          if (id && id !== entry.id) {
            suppressScrollJumpRef.current = true;
            onVisibleEntryChange(id);
          }
        }
      },
      {
        root,
        rootMargin: '-12% 0px -70% 0px',
        threshold: 0.01,
      }
    );

    for (const item of displayedEntries) {
      const el = entryRefs.current[item.id];
      if (el) observer.observe(el);
    }

    return () => observer.disconnect();
  }, [flowMode, displayedEntries, entry.id, onVisibleEntryChange]);

  const jumpToEntry = (id: string) => {
    if (flowMode === 'single') {
      onSelectEntry(id);
      return;
    }
    const targetEl = entryRefs.current[id];
    if (targetEl) {
      targetEl.scrollIntoView({ behavior: 'smooth', block: 'start' });
      suppressScrollJumpRef.current = true;
      onVisibleEntryChange(id);
    }
  };

  const jumpToChapterInSaga = (chapterId: string) => {
    const chEntries = getEntriesByChapter(chapterId);
    if (chEntries.length > 0) {
      jumpToEntry(chEntries[0].id);
    }
  };

  const jumpToSection = (key: string) => {
    setActiveSectionKey(key);
    const el = sectionRefs.current[key];
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  const handleRateChange = (newRate: number) => {
    changeRate(newRate);
    onUpdateSettings({ speechRate: newRate });
  };

  const handleSelectProfile = (profileId: string) => {
    selectProfile(profileId);
    onUpdateSettings({ narratorProfileId: profileId });
  };

  const handleSelectVoice = (voiceName: string) => {
    selectVoice(voiceName);
    onUpdateSettings({ preferredVoiceName: voiceName });
  };

  const handleShareCard = async (targetEntry: EncyclopediaEntry) => {
    try {
      setShareStatus({ entryId: targetEntry.id, msg: 'جاري تجهيز البطاقة...' });
      const res = await shareOrDownloadCard(targetEntry);
      setShareStatus({
        entryId: targetEntry.id,
        msg: res === 'shared' ? 'تمت المشاركة بنجاح' : 'تم حفظ بطاقة الصورة على جهازك',
      });
      window.setTimeout(() => setShareStatus(null), 3500);
    } catch {
      setShareStatus({ entryId: targetEntry.id, msg: 'تعذّر إنشاء البطاقة' });
      window.setTimeout(() => setShareStatus(null), 2500);
    }
  };

  const activeNarrationTitle =
    speech.currentIndex >= 0 && paragraphMeta[speech.currentIndex]
      ? paragraphMeta[speech.currentIndex].entryTitle
      : flowMode === 'chapter'
        ? `الفصل ${activeChapter.number}: ${activeChapter.shortTitle}`
        : flowMode === 'saga'
          ? 'السرد المتصل للموسوعة كاملة'
          : entry.title;

  const chapterEntriesForPills = useMemo(
    () => getEntriesByChapter(entry.chapterId),
    [entry.chapterId]
  );

  return (
    <div className="flex flex-col h-full w-full min-h-0">
      {/* Sticky Flow Mode + Era/Section Jump Pills Bar */}
      <div
        className="w-full border-b px-3 py-2 md:px-6 space-y-2 shrink-0 z-20"
        style={{
          backgroundColor: 'var(--bg-card)',
          borderColor: 'var(--border-subtle)',
        }}
      >
        {/* Row 1: Flow Mode Switcher + Quick Actions */}
        <div className="flex items-center justify-between gap-2 flex-wrap">
          <div className="flex items-center gap-1.5 flex-wrap">
            {(
              [
                ['chapter', `الفصل متصلاً (${chapterEntriesForPills.length})`],
                ['saga', `الموسوعة متصلة (${ALL_ENTRIES.length})`],
                ['single', 'الموضوع الحالي'],
              ] as [ReadingFlowMode, string][]
            ).map(([mode, label]) => {
              const active = flowMode === mode;
              return (
                <button
                  key={mode}
                  type="button"
                  onClick={() => onChangeFlowMode(mode)}
                  className="px-2.5 py-1 rounded-lg text-[11px] font-extrabold border transition-colors"
                  style={{
                    backgroundColor: active ? 'var(--emerald)' : 'var(--bg-elevated)',
                    borderColor: active ? 'var(--emerald)' : 'var(--border-subtle)',
                    color: active ? '#FFFFFF' : 'var(--text-primary)',
                  }}
                >
                  {label}
                </button>
              );
            })}
          </div>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => {
                const idx = entryStartParaIdx[entry.id] ?? 0;
                speakFrom(idx, 0);
              }}
              className="px-2.5 py-1 rounded-lg text-[11px] font-extrabold border flex items-center gap-1"
              style={{
                backgroundColor: 'var(--bg-accent-soft)',
                borderColor: 'var(--emerald)',
                color: 'var(--emerald)',
              }}
              title="ابدأ الاستماع من هذا الموضوع وواصل التتابع"
            >
              <UiIcon type="play" className="w-3 h-3" />
              <span>اسمع من هنا متصلاً</span>
            </button>

            <button
              type="button"
              onClick={() => setShowTypographyBar((v) => !v)}
              className="px-2.5 py-1 rounded-lg text-[11px] font-bold border"
              style={{
                backgroundColor: showTypographyBar ? 'var(--bg-accent-soft)' : 'var(--bg-elevated)',
                borderColor: showTypographyBar ? 'var(--emerald)' : 'var(--border-subtle)',
                color: showTypographyBar ? 'var(--emerald)' : 'var(--text-primary)',
              }}
              title="إعدادات حجم الخط والتباعد"
            >
              أ+ / أ-
            </button>
          </div>
        </div>

        {/* Optional Compact Typography Bar */}
        {showTypographyBar && (
          <div
            className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t text-xs"
            style={{ borderColor: 'var(--border-subtle)' }}
          >
            <div className="flex items-center gap-2">
              <span className="font-bold" style={{ color: 'var(--text-muted)' }}>
                حجم الخط:
              </span>
              <button
                type="button"
                onClick={() => onUpdateSettings({ fontSize: Math.max(16, settings.fontSize - 2) })}
                className="px-2.5 py-1 rounded-lg border font-bold"
                style={{ borderColor: 'var(--border-subtle)', color: 'var(--text-primary)' }}
              >
                أ-
              </button>
              <span className="font-bold w-8 text-center">{settings.fontSize}</span>
              <button
                type="button"
                onClick={() => onUpdateSettings({ fontSize: Math.min(26, settings.fontSize + 2) })}
                className="px-2.5 py-1 rounded-lg border font-bold"
                style={{ borderColor: 'var(--border-subtle)', color: 'var(--text-primary)' }}
              >
                أ+
              </button>
            </div>

            <div className="flex items-center gap-2">
              <span className="font-bold" style={{ color: 'var(--text-muted)' }}>
                تباعد الأسطر:
              </span>
              {[1.75, 2.0, 2.25].map((lh) => (
                <button
                  key={lh}
                  type="button"
                  onClick={() => onUpdateSettings({ lineHeight: lh })}
                  className="px-2 py-1 rounded-lg border font-bold"
                  style={{
                    backgroundColor:
                      settings.lineHeight === lh ? 'var(--bg-accent-soft)' : 'transparent',
                    borderColor:
                      settings.lineHeight === lh ? 'var(--emerald)' : 'var(--border-subtle)',
                    color:
                      settings.lineHeight === lh ? 'var(--emerald)' : 'var(--text-secondary)',
                  }}
                >
                  {lh === 1.75 ? 'عادي' : lh === 2.0 ? 'مريح' : 'واسع'}
                </button>
              ))}
            </div>
          </div>
        )}

        {/* Row 2: Sticky Jump Pills (Sections in Single Mode, Era/Entries in Continuous Modes) */}
        <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5 no-scrollbar">
          {flowMode === 'saga' && (
            <>
              {CHAPTERS.map((ch) => {
                const isChActive = ch.id === entry.chapterId;
                return (
                  <button
                    key={ch.id}
                    type="button"
                    onClick={() => jumpToChapterInSaga(ch.id)}
                    className="px-2.5 py-1 rounded-full text-[11px] font-extrabold border shrink-0 transition-colors"
                    style={{
                      backgroundColor: isChActive ? 'var(--gold)' : 'var(--bg-page)',
                      borderColor: isChActive ? 'var(--gold)' : 'var(--border-gold)',
                      color: isChActive ? '#FFFFFF' : 'var(--gold)',
                    }}
                  >
                    ف{ch.number}: {ch.shortTitle}
                  </button>
                );
              })}
              <span className="text-xs px-1 shrink-0" style={{ color: 'var(--border-gold)' }}>
                |
              </span>
            </>
          )}

          {flowMode === 'single' ? (
            <>
              {entry.sections.map((sec, idx) => {
                const key = `sec-${idx}`;
                const active = activeSectionKey === key;
                return (
                  <button
                    key={key}
                    type="button"
                    onClick={() => jumpToSection(key)}
                    className="px-2.5 py-1 rounded-full text-[11px] font-bold border shrink-0 transition-colors"
                    style={{
                      backgroundColor: active ? 'var(--bg-accent-soft)' : 'var(--bg-page)',
                      borderColor: active ? 'var(--emerald)' : 'var(--border-subtle)',
                      color: active ? 'var(--emerald)' : 'var(--text-secondary)',
                    }}
                  >
                    {idx + 1}. {sec.heading}
                  </button>
                );
              })}
              {[
                ['evidence', 'الشواهد والأدلة'],
                ['fairness', 'ميزان الإنصاف'],
                ['sources', 'المصادر'],
              ].map(([key, label]) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => jumpToSection(key)}
                  className="px-2.5 py-1 rounded-full text-[11px] font-bold border shrink-0"
                  style={{
                    backgroundColor: activeSectionKey === key ? 'var(--bg-accent-soft)' : 'var(--bg-page)',
                    borderColor: activeSectionKey === key ? 'var(--emerald)' : 'var(--border-subtle)',
                    color: activeSectionKey === key ? 'var(--emerald)' : 'var(--text-secondary)',
                  }}
                >
                  {label}
                </button>
              ))}
            </>
          ) : (
            chapterEntriesForPills.map((item, idx) => {
              const active = item.id === entry.id;
              const shortLabel = item.title.split('—')[0].trim();
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => jumpToEntry(item.id)}
                  className="px-2.5 py-1 rounded-full text-[11px] font-bold border shrink-0 transition-colors"
                  style={{
                    backgroundColor: active ? 'var(--bg-accent-soft)' : 'var(--bg-page)',
                    borderColor: active ? 'var(--emerald)' : 'var(--border-subtle)',
                    color: active ? 'var(--emerald)' : 'var(--text-secondary)',
                  }}
                >
                  {idx + 1}. {shortLabel}
                </button>
              );
            })
          )}
        </div>
      </div>

      {/* Main Scrollable Reading Flow */}
      <div ref={scrollRef} className="app-scroll flex-1 min-h-0 px-4 py-4 md:px-8 md:py-6">
        <div className="max-w-4xl mx-auto space-y-10 pb-10">
          {entryBlocks.map(({ item, sections }, blockIdx) => {
            const prevBlock = blockIdx > 0 ? entryBlocks[blockIdx - 1].item : null;
            const showChapterBanner =
              flowMode !== 'single' && (!prevBlock || prevBlock.chapterId !== item.chapterId);
            const blockChapter = CHAPTERS.find((c) => c.id === item.chapterId);
            const isBookmarked = bookmarkedIds.includes(item.id);

            const relatedEntries = (item.relatedIds || [])
              .map((id) => ENTRY_MAP[id])
              .filter((rel): rel is EncyclopediaEntry => Boolean(rel));

            return (
              <React.Fragment key={item.id}>
                {showChapterBanner && blockChapter && (
                  <div
                    className="rounded-2xl p-5 text-white border space-y-1.5"
                    style={{
                      backgroundColor: blockChapter.accentColor || '#065F46',
                      borderColor: '#C89D3C',
                    }}
                  >
                    <div className="flex items-center gap-2 text-xs font-bold" style={{ color: '#FDE68A' }}>
                      <TopicIcon name={blockChapter.icon} className="w-4 h-4" />
                      <span>
                        الفصل {blockChapter.number} — السرد التاريخي المتصل
                      </span>
                    </div>
                    <h2 className="text-xl md:text-2xl font-extrabold">{blockChapter.title}</h2>
                    <p className="text-xs md:text-sm opacity-90">{blockChapter.subtitle}</p>
                  </div>
                )}

                <article
                  id={`entry-${item.id}`}
                  data-entry-id={item.id}
                  ref={(el) => {
                    entryRefs.current[item.id] = el;
                  }}
                  className="space-y-6 scroll-mt-4"
                >
                  {/* Header Banner Card */}
                  <header className="card-gold rounded-2xl p-5 md:p-7 space-y-4">
                    <div className="flex items-start justify-between gap-3 flex-wrap">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span
                          className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold text-white"
                          style={{ backgroundColor: 'var(--emerald)' }}
                        >
                          <TopicIcon name={item.icon} className="w-3.5 h-3.5" />
                          <span>{CATEGORY_LABELS[item.category]}</span>
                        </span>
                        <span
                          className="px-2.5 py-1 rounded-full text-xs font-semibold"
                          style={{
                            backgroundColor: 'var(--bg-elevated)',
                            color: 'var(--gold)',
                          }}
                        >
                          {item.era}
                        </span>
                        <span
                          className="px-2.5 py-1 rounded-full text-xs font-semibold"
                          style={{
                            backgroundColor: 'var(--bg-elevated)',
                            color: 'var(--lapis)',
                          }}
                        >
                          {item.hijriDate} • {item.gregorianDate}
                        </span>
                      </div>

                      <div className="flex items-center gap-2 flex-wrap">
                        <button
                          type="button"
                          onClick={() => speakFrom(entryStartParaIdx[item.id] ?? 0, 0)}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold text-white"
                          style={{ backgroundColor: 'var(--emerald)' }}
                        >
                          <UiIcon type="play" className="w-3.5 h-3.5" />
                          <span>استماع من البداية</span>
                        </button>

                        <button
                          type="button"
                          onClick={() => onToggleBookmark(item.id)}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold border"
                          style={{
                            backgroundColor: isBookmarked ? 'var(--bg-accent-soft)' : 'var(--bg-elevated)',
                            borderColor: isBookmarked ? 'var(--emerald)' : 'var(--border-subtle)',
                            color: isBookmarked ? 'var(--emerald)' : 'var(--text-secondary)',
                          }}
                        >
                          <UiIcon type="bookmark" className="w-4 h-4" />
                          <span>{isBookmarked ? 'محفوظ بالمفضلة' : 'حفظ'}</span>
                        </button>

                        <button
                          type="button"
                          onClick={() => handleShareCard(item)}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold border"
                          style={{
                            backgroundColor: 'var(--bg-elevated)',
                            borderColor: 'var(--border-gold)',
                            color: 'var(--gold)',
                          }}
                        >
                          <UiIcon type="share" className="w-4 h-4" />
                          <span>بطاقة</span>
                        </button>
                      </div>
                    </div>

                    {shareStatus && shareStatus.entryId === item.id && (
                      <div
                        className="text-xs font-bold px-3 py-2 rounded-lg"
                        style={{
                          backgroundColor: 'var(--bg-accent-soft)',
                          color: 'var(--emerald)',
                        }}
                      >
                        {shareStatus.msg}
                      </div>
                    )}

                    <div>
                      <h1
                        className="text-2xl md:text-3xl font-extrabold leading-snug"
                        style={{ color: 'var(--text-primary)' }}
                      >
                        {item.title}
                      </h1>
                      <p className="mt-2 text-sm md:text-base" style={{ color: 'var(--text-secondary)' }}>
                        {item.subtitle}
                      </p>
                    </div>

                    <p
                      className="font-reading text-base md:text-lg p-3.5 rounded-xl border-r-4"
                      style={{
                        backgroundColor: 'var(--bg-elevated)',
                        borderColor: 'var(--border-gold)',
                        color: 'var(--text-primary)',
                        lineHeight: 1.85,
                      }}
                    >
                      {item.summary}
                    </p>

                    <div className="flex flex-wrap items-center gap-2 pt-1 text-xs">
                      <span className="font-bold" style={{ color: 'var(--text-muted)' }}>
                        المكان: {item.location}
                      </span>
                      <span style={{ color: 'var(--border-gold)' }}>|</span>
                      <span className="font-bold" style={{ color: 'var(--text-muted)' }}>
                        أبرز الشخصيات:
                      </span>
                      {item.keyFigures.map((fig) => (
                        <span
                          key={fig}
                          className="px-2 py-0.5 rounded-md border"
                          style={{
                            backgroundColor: 'var(--bg-page)',
                            borderColor: 'var(--border-subtle)',
                            color: 'var(--text-secondary)',
                          }}
                        >
                          {fig}
                        </span>
                      ))}
                    </div>
                  </header>

                  {/* Narrative Sections */}
                  <div className="space-y-5">
                    {sections.map((sec, sIdx) => (
                      <section
                        key={sec.heading}
                        ref={(el) => {
                          if (item.id === entry.id) {
                            sectionRefs.current[`sec-${sIdx}`] = el;
                          }
                        }}
                        className="card-heritage rounded-2xl p-5 md:p-7 space-y-4 scroll-mt-4"
                      >
                        <h2
                          className="text-lg md:text-xl font-extrabold flex items-center gap-2 pb-2 border-b"
                          style={{
                            color: 'var(--emerald)',
                            borderColor: 'var(--border-subtle)',
                          }}
                        >
                          <span
                            className="w-2 h-6 rounded-full inline-block shrink-0"
                            style={{ backgroundColor: 'var(--border-gold)' }}
                          />
                          <span>{sec.heading}</span>
                        </h2>

                        <div className="space-y-3.5">
                          {sec.items.map(({ text, globalIdx }) => {
                            const isActive = speech.currentIndex === globalIdx;
                            return (
                              <p
                                key={globalIdx}
                                ref={(el) => {
                                  paraRefs.current[globalIdx] = el;
                                }}
                                onClick={() => speakFrom(globalIdx, 0)}
                                title="اضغط للاستماع بدءاً من هذه الفقرة"
                                className="font-reading rounded-xl px-3 py-2 cursor-pointer transition-colors"
                                style={{
                                  fontSize: `${settings.fontSize}px`,
                                  lineHeight: settings.lineHeight,
                                  backgroundColor: isActive ? 'var(--bg-highlight)' : 'transparent',
                                  borderRight: isActive
                                    ? '4px solid var(--emerald)'
                                    : '4px solid transparent',
                                  color: 'var(--text-primary)',
                                }}
                              >
                                {text}
                              </p>
                            );
                          })}
                        </div>
                      </section>
                    ))}
                  </div>

                  {/* Evidence Box */}
                  <section
                    ref={(el) => {
                      if (item.id === entry.id) sectionRefs.current['evidence'] = el;
                    }}
                    className="rounded-2xl p-5 md:p-6 border space-y-3 scroll-mt-4"
                    style={{
                      backgroundColor: 'var(--bg-accent-soft)',
                      borderColor: 'var(--emerald)',
                    }}
                  >
                    <h3
                      className="text-base md:text-lg font-extrabold flex items-center gap-2"
                      style={{ color: 'var(--emerald)' }}
                    >
                      <TopicIcon name="scroll" className="w-5 h-5" />
                      <span>{item.evidenceBox.title}</span>
                    </h3>
                    <ul className="space-y-2 text-sm md:text-base font-reading" style={{ lineHeight: 1.85 }}>
                      {item.evidenceBox.points.map((pt, i) => (
                        <li key={i} className="flex items-start gap-2">
                          <span
                            className="mt-2 w-2 h-2 rounded-full shrink-0"
                            style={{ backgroundColor: 'var(--emerald)' }}
                          />
                          <span>{pt}</span>
                        </li>
                      ))}
                    </ul>
                  </section>

                  {/* Fairness Scale */}
                  <section
                    ref={(el) => {
                      if (item.id === entry.id) sectionRefs.current['fairness'] = el;
                    }}
                    className="card-gold rounded-2xl p-5 md:p-6 space-y-4 scroll-mt-4"
                  >
                    <h3
                      className="text-base md:text-lg font-extrabold flex items-center gap-2"
                      style={{ color: 'var(--gold)' }}
                    >
                      <TopicIcon name="scale" className="w-5 h-5" />
                      <span>ميزان الإنصاف والأدلة التاريخية</span>
                    </h3>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      <div
                        className="rounded-xl p-4 border space-y-2"
                        style={{
                          backgroundColor: 'var(--bg-page)',
                          borderColor: 'var(--border-subtle)',
                        }}
                      >
                        <h4 className="text-sm font-extrabold" style={{ color: 'var(--emerald)' }}>
                          الإنجازات ومواطن القوة
                        </h4>
                        <ul className="space-y-1.5 text-sm font-reading" style={{ lineHeight: 1.8 }}>
                          {item.fairnessScale.achievements.map((ach, i) => (
                            <li key={i}>• {ach}</li>
                          ))}
                        </ul>
                      </div>

                      <div
                        className="rounded-xl p-4 border space-y-2"
                        style={{
                          backgroundColor: 'var(--bg-page)',
                          borderColor: 'var(--border-subtle)',
                        }}
                      >
                        <h4 className="text-sm font-extrabold" style={{ color: 'var(--gold)' }}>
                          الانتقادات والتحديات بموضوعية
                        </h4>
                        <ul className="space-y-1.5 text-sm font-reading" style={{ lineHeight: 1.8 }}>
                          {item.fairnessScale.criticisms.map((crit, i) => (
                            <li key={i}>• {crit}</li>
                          ))}
                        </ul>
                      </div>
                    </div>

                    <div
                      className="rounded-xl p-3.5 text-sm md:text-base font-reading border-r-4"
                      style={{
                        backgroundColor: 'var(--bg-elevated)',
                        borderColor: 'var(--lapis)',
                        lineHeight: 1.85,
                      }}
                    >
                      <strong className="font-ui text-xs ml-1.5" style={{ color: 'var(--lapis)' }}>
                        الخلاصة التاريخية:
                      </strong>
                      {item.fairnessScale.verdict}
                    </div>
                  </section>

                  {/* Quote & Primary Sources */}
                  <section
                    ref={(el) => {
                      if (item.id === entry.id) sectionRefs.current['sources'] = el;
                    }}
                    className="space-y-4 scroll-mt-4"
                  >
                    <div className="card-heritage rounded-2xl p-5 md:p-6 space-y-3 text-center">
                      <p
                        className="font-reading text-xl md:text-2xl font-bold"
                        style={{ color: 'var(--emerald)', lineHeight: 1.8 }}
                      >
                        {item.quote.text}
                      </p>
                      <p className="text-xs md:text-sm font-semibold" style={{ color: 'var(--text-muted)' }}>
                        — {item.quote.attribution}
                      </p>
                      <div className="pt-2">
                        <button
                          type="button"
                          onClick={() => handleShareCard(item)}
                          className="inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold text-white"
                          style={{ backgroundColor: 'var(--emerald)' }}
                        >
                          <UiIcon type="share" className="w-4 h-4" />
                          <span>مشاركة أو تحميل بطاقة الاقتباس كصورة</span>
                        </button>
                      </div>
                    </div>

                    <div className="card-heritage rounded-2xl p-5 space-y-2.5">
                      <h3 className="text-sm font-extrabold flex items-center gap-2" style={{ color: 'var(--lapis)' }}>
                        <TopicIcon name="book" className="w-4 h-4" />
                        <span>المصادر والمراجع التاريخية المعتبرة</span>
                      </h3>
                      <div className="flex flex-wrap gap-2">
                        {item.primarySources.map((src) => (
                          <span
                            key={src}
                            className="px-3 py-1 rounded-lg text-xs font-semibold border"
                            style={{
                              backgroundColor: 'var(--bg-page)',
                              borderColor: 'var(--border-subtle)',
                              color: 'var(--text-secondary)',
                            }}
                          >
                            {src}
                          </span>
                        ))}
                      </div>
                    </div>
                  </section>

                  {/* Related Entries in Single Mode */}
                  {flowMode === 'single' && relatedEntries.length > 0 && (
                    <section className="space-y-2.5">
                      <h3 className="text-sm font-extrabold" style={{ color: 'var(--text-secondary)' }}>
                        موضوعات ووثائق مرتبطة:
                      </h3>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        {relatedEntries.map((rel) => (
                          <button
                            key={rel.id}
                            type="button"
                            onClick={() => onSelectEntry(rel.id)}
                            className="card-heritage rounded-xl p-3.5 text-right flex items-center gap-3 hover:border-[var(--border-gold)] transition-colors"
                          >
                            <span
                              className="w-9 h-9 rounded-lg flex items-center justify-center shrink-0"
                              style={{ backgroundColor: 'var(--bg-elevated)', color: 'var(--emerald)' }}
                            >
                              <TopicIcon name={rel.icon} className="w-5 h-5" />
                            </span>
                            <div className="min-w-0">
                              <p className="text-sm font-bold truncate" style={{ color: 'var(--text-primary)' }}>
                                {rel.title}
                              </p>
                              <p className="text-xs truncate" style={{ color: 'var(--text-muted)' }}>
                                {rel.hijriDate} • {CATEGORY_LABELS[rel.category]}
                              </p>
                            </div>
                          </button>
                        ))}
                      </div>
                    </section>
                  )}

                  {/* Chronological divider between continuous entries */}
                  {flowMode !== 'single' && blockIdx < entryBlocks.length - 1 && (
                    <div className="flex items-center gap-3 py-3">
                      <div className="flex-1 h-px" style={{ backgroundColor: 'var(--border-gold)' }} />
                      <span
                        className="text-xs font-extrabold px-3 py-1 rounded-full border"
                        style={{
                          backgroundColor: 'var(--bg-elevated)',
                          borderColor: 'var(--border-gold)',
                          color: 'var(--gold)',
                        }}
                      >
                        يتصل السرد بالمحطة التالية ↓
                      </span>
                      <div className="flex-1 h-px" style={{ backgroundColor: 'var(--border-gold)' }} />
                    </div>
                  )}
                </article>
              </React.Fragment>
            );
          })}

          {/* Bottom Flow Navigation */}
          {flowMode === 'single' && (
            <nav aria-label="خيط الربط الزمني" className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2">
              {prev ? (
                <button
                  type="button"
                  onClick={() => onSelectEntry(prev.id)}
                  className="card-gold rounded-xl p-4 text-right flex items-center gap-3"
                >
                  <UiIcon type="chevronRight" className="w-5 h-5 shrink-0" />
                  <div className="min-w-0">
                    <span className="text-[11px] font-bold block" style={{ color: 'var(--gold)' }}>
                      خيط الربط الزمني — السابق
                    </span>
                    <span className="text-sm font-bold block truncate">{prev.title}</span>
                  </div>
                </button>
              ) : (
                <div />
              )}

              {next && (
                <button
                  type="button"
                  onClick={() => onSelectEntry(next.id)}
                  className="card-gold rounded-xl p-4 text-left flex items-center justify-end gap-3"
                >
                  <div className="min-w-0">
                    <span className="text-[11px] font-bold block" style={{ color: 'var(--gold)' }}>
                      خيط الربط الزمني — التالي
                    </span>
                    <span className="text-sm font-bold block truncate">{next.title}</span>
                  </div>
                  <UiIcon type="chevronLeft" className="w-5 h-5 shrink-0" />
                </button>
              )}
            </nav>
          )}

          {flowMode === 'chapter' && nextChapter && (
            <div className="pt-2">
              <button
                type="button"
                onClick={() => onSelectEntry(nextChapter.firstEntry.id)}
                className="w-full card-gold rounded-2xl p-5 flex items-center justify-between gap-3 text-right hover:opacity-95"
              >
                <div className="space-y-1">
                  <span className="text-xs font-extrabold block" style={{ color: 'var(--gold)' }}>
                    مواصلة السرد المتصل إلى الفصل {nextChapter.chapter.number}
                  </span>
                  <span className="text-base md:text-lg font-extrabold block">
                    {nextChapter.chapter.title}
                  </span>
                </div>
                <UiIcon type="chevronLeft" className="w-6 h-6 shrink-0" />
              </button>
            </div>
          )}

          {flowMode === 'saga' && (
            <div
              className="card-gold rounded-2xl p-6 text-center space-y-2"
              style={{ backgroundColor: 'var(--bg-accent-soft)' }}
            >
              <p className="text-base font-extrabold" style={{ color: 'var(--emerald)' }}>
                تمت رحلة السرد المتصل الكاملة لموسوعة آفاق التاريخ ({ALL_ENTRIES.length} محطة تاريخية)
              </p>
              <p className="text-xs" style={{ color: 'var(--text-secondary)' }}>
                من عام الجماعة 41 هـ حتى نهاية البيت الأيوبي وميلاد دولة المماليك
              </p>
            </div>
          )}
        </div>
      </div>

      {/* Follow-Along Strict-Arabic TTS Bottom Audio Bar */}
      <AudioPlayerBar
        title={activeNarrationTitle}
        totalParagraphs={flatParagraphs.length}
        speech={speech}
        onTogglePlay={togglePlayPause}
        onRestart={restart}
        onStop={stop}
        onRateChange={handleRateChange}
        onSleepChange={setSleepTimer}
        onSelectProfile={handleSelectProfile}
        onSelectVoice={handleSelectVoice}
      />
    </div>
  );
};
