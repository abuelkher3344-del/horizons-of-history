import React, { useEffect, useMemo, useRef, useState } from 'react';
import { EncyclopediaEntry, ReaderSettings } from '../types/encyclopedia';
import { CATEGORY_LABELS, ENTRY_MAP, getAdjacentEntries } from '../data';
import { useSpeechReader } from '../hooks/useSpeechReader';
import { shareOrDownloadCard } from '../utils/shareCard';
import { AudioPlayerBar } from './AudioPlayerBar';
import { TopicIcon, UiIcon } from './Icons';

interface ArticleViewProps {
  entry: EncyclopediaEntry;
  settings: ReaderSettings;
  isBookmarked: boolean;
  onToggleBookmark: (id: string) => void;
  onSelectEntry: (id: string) => void;
  onUpdateSettings: (patch: Partial<ReaderSettings>) => void;
  onSaveParagraphPosition: (entryId: string, paragraphIndex: number) => void;
}

export const ArticleView: React.FC<ArticleViewProps> = ({
  entry,
  settings,
  isBookmarked,
  onToggleBookmark,
  onSelectEntry,
  onUpdateSettings,
  onSaveParagraphPosition,
}) => {
  const scrollRef = useRef<HTMLDivElement | null>(null);
  const paraRefs = useRef<Record<number, HTMLParagraphElement | null>>({});
  const [shareStatus, setShareStatus] = useState<string | null>(null);

  // Flatten paragraphs for Follow-Along TTS
  const { flatParagraphs, sectionRanges } = useMemo(() => {
    const list: string[] = [];
    const ranges: { heading: string; items: { text: string; globalIdx: number }[] }[] = [];

    for (const sec of entry.sections) {
      const items: { text: string; globalIdx: number }[] = [];
      for (const p of sec.paragraphs) {
        items.push({ text: p, globalIdx: list.length });
        list.push(p);
      }
      ranges.push({ heading: sec.heading, items });
    }
    return { flatParagraphs: list, sectionRanges: ranges };
  }, [entry]);

  const handleParagraphChange = (idx: number) => {
    onSaveParagraphPosition(entry.id, idx);
    const el = paraRefs.current[idx];
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }
  };

  const { state: speech, speakFrom, togglePlayPause, stop, changeRate, setSleepTimer } =
    useSpeechReader(flatParagraphs, settings.speechRate, handleParagraphChange);

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTo({ top: 0, behavior: 'auto' });
    }
    setShareStatus(null);
  }, [entry.id]);

  const { prev, next } = useMemo(() => getAdjacentEntries(entry.id), [entry.id]);

  const relatedEntries = useMemo(() => {
    return (entry.relatedIds || [])
      .map((id) => ENTRY_MAP[id])
      .filter((item): item is EncyclopediaEntry => Boolean(item));
  }, [entry.relatedIds]);

  const handleRateChange = (newRate: number) => {
    changeRate(newRate);
    onUpdateSettings({ speechRate: newRate });
  };

  const handleShareCard = async () => {
    try {
      setShareStatus('جاري تجهيز البطاقة...');
      const res = await shareOrDownloadCard(entry);
      setShareStatus(res === 'shared' ? 'تمت المشاركة بنجاح' : 'تم حفظ بطاقة الصورة على جهازك');
      window.setTimeout(() => setShareStatus(null), 3500);
    } catch {
      setShareStatus('تعذّر إنشاء البطاقة');
      window.setTimeout(() => setShareStatus(null), 2500);
    }
  };

  return (
    <div className="flex flex-col h-full w-full min-h-0">
      <div ref={scrollRef} className="app-scroll flex-1 min-h-0 px-4 py-4 md:px-8 md:py-6">
        <article className="max-w-4xl mx-auto space-y-6 pb-8">
          {/* Header Banner Card */}
          <header className="card-gold rounded-2xl p-5 md:p-7 space-y-4">
            <div className="flex items-start justify-between gap-3 flex-wrap">
              <div className="flex items-center gap-2 flex-wrap">
                <span
                  className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold text-white"
                  style={{ backgroundColor: 'var(--emerald)' }}
                >
                  <TopicIcon name={entry.icon} className="w-3.5 h-3.5" />
                  <span>{CATEGORY_LABELS[entry.category]}</span>
                </span>
                <span
                  className="px-2.5 py-1 rounded-full text-xs font-semibold"
                  style={{
                    backgroundColor: 'var(--bg-elevated)',
                    color: 'var(--gold)',
                  }}
                >
                  {entry.era}
                </span>
                <span
                  className="px-2.5 py-1 rounded-full text-xs font-semibold"
                  style={{
                    backgroundColor: 'var(--bg-elevated)',
                    color: 'var(--lapis)',
                  }}
                >
                  {entry.hijriDate} • {entry.gregorianDate}
                </span>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => onToggleBookmark(entry.id)}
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
                  onClick={handleShareCard}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold border"
                  style={{
                    backgroundColor: 'var(--bg-elevated)',
                    borderColor: 'var(--border-gold)',
                    color: 'var(--gold)',
                  }}
                >
                  <UiIcon type="share" className="w-4 h-4" />
                  <span>بطاقة للمشاركة</span>
                </button>
              </div>
            </div>

            {shareStatus && (
              <div
                className="text-xs font-bold px-3 py-2 rounded-lg"
                style={{
                  backgroundColor: 'var(--bg-accent-soft)',
                  color: 'var(--emerald)',
                }}
              >
                {shareStatus}
              </div>
            )}

            <div>
              <h1
                className="text-2xl md:text-3xl font-extrabold leading-snug"
                style={{ color: 'var(--text-primary)' }}
              >
                {entry.title}
              </h1>
              <p className="mt-2 text-sm md:text-base" style={{ color: 'var(--text-secondary)' }}>
                {entry.subtitle}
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
              {entry.summary}
            </p>

            {/* Metadata & Key Figures */}
            <div className="flex flex-wrap items-center gap-2 pt-1 text-xs">
              <span className="font-bold" style={{ color: 'var(--text-muted)' }}>
                المكان: {entry.location}
              </span>
              <span style={{ color: 'var(--border-gold)' }}>|</span>
              <span className="font-bold" style={{ color: 'var(--text-muted)' }}>
                أبرز الشخصيات:
              </span>
              {entry.keyFigures.map((fig) => (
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

            {/* Instant Typography Controls */}
            <div
              className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t text-xs"
              style={{ borderColor: 'var(--border-subtle)' }}
            >
              <div className="flex items-center gap-2">
                <span className="font-bold" style={{ color: 'var(--text-muted)' }}>
                  حجم الخط:
                </span>
                <button
                  type="button"
                  onClick={() =>
                    onUpdateSettings({ fontSize: Math.max(16, settings.fontSize - 2) })
                  }
                  className="px-2.5 py-1 rounded-lg border font-bold"
                  style={{ borderColor: 'var(--border-subtle)', color: 'var(--text-primary)' }}
                >
                  أ-
                </button>
                <span className="font-bold w-8 text-center">{settings.fontSize}</span>
                <button
                  type="button"
                  onClick={() =>
                    onUpdateSettings({ fontSize: Math.min(26, settings.fontSize + 2) })
                  }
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
          </header>

          {/* Narrative Sections (Amiri reading font + Follow-Along TTS Highlight) */}
          <div className="space-y-5">
            {sectionRanges.map((sec) => (
              <section key={sec.heading} className="card-heritage rounded-2xl p-5 md:p-7 space-y-4">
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
                        onClick={() => speakFrom(globalIdx)}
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
            className="rounded-2xl p-5 md:p-6 border space-y-3"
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
              <span>{entry.evidenceBox.title}</span>
            </h3>
            <ul className="space-y-2 text-sm md:text-base font-reading" style={{ lineHeight: 1.85 }}>
              {entry.evidenceBox.points.map((pt, i) => (
                <li key={i} className="flex items-start gap-2">
                  <span className="mt-2 w-2 h-2 rounded-full shrink-0" style={{ backgroundColor: 'var(--emerald)' }} />
                  <span>{pt}</span>
                </li>
              ))}
            </ul>
          </section>

          {/* Fairness & Evidence Scale Card («ميزان الإنصاف والأدلة») */}
          <section className="card-gold rounded-2xl p-5 md:p-6 space-y-4">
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
                  {entry.fairnessScale.achievements.map((item, i) => (
                    <li key={i}>• {item}</li>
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
                  {entry.fairnessScale.criticisms.map((item, i) => (
                    <li key={i}>• {item}</li>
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
              {entry.fairnessScale.verdict}
            </div>
          </section>

          {/* Verified Quote & Shareable Card */}
          <section className="card-heritage rounded-2xl p-5 md:p-6 space-y-3 text-center">
            <p
              className="font-reading text-xl md:text-2xl font-bold"
              style={{ color: 'var(--emerald)', lineHeight: 1.8 }}
            >
              {entry.quote.text}
            </p>
            <p className="text-xs md:text-sm font-semibold" style={{ color: 'var(--text-muted)' }}>
              — {entry.quote.attribution}
            </p>
            <div className="pt-2">
              <button
                type="button"
                onClick={handleShareCard}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold text-white"
                style={{ backgroundColor: 'var(--emerald)' }}
              >
                <UiIcon type="share" className="w-4 h-4" />
                <span>مشاركة أو تحميل بطاقة الاقتباس كصورة</span>
              </button>
            </div>
          </section>

          {/* Primary Historical Sources */}
          <section className="card-heritage rounded-2xl p-5 space-y-2.5">
            <h3 className="text-sm font-extrabold flex items-center gap-2" style={{ color: 'var(--lapis)' }}>
              <TopicIcon name="book" className="w-4 h-4" />
              <span>المصادر والمراجع التاريخية المعتبرة</span>
            </h3>
            <div className="flex flex-wrap gap-2">
              {entry.primarySources.map((src) => (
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
          </section>

          {/* Related Entries */}
          {relatedEntries.length > 0 && (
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

          {/* Chronological Thread («خيط الربط الزمني») */}
          <nav
            aria-label="خيط الربط الزمني"
            className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2"
          >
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
        </article>
      </div>

      {/* Follow-Along TTS Bottom Audio Bar */}
      <AudioPlayerBar
        title={entry.title}
        totalParagraphs={flatParagraphs.length}
        speech={speech}
        onTogglePlay={togglePlayPause}
        onStop={stop}
        onRateChange={handleRateChange}
        onSleepChange={setSleepTimer}
      />
    </div>
  );
};
