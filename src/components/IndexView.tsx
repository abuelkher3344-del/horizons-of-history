import React, { useState } from 'react';
import { ALL_ENTRIES, CHAPTERS, CATEGORY_LABELS, getEntriesByBranch, getEntriesByChapter } from '../data';
import { TopicIcon, UiIcon } from './Icons';

interface IndexViewProps {
  activeEntryId: string | null;
  readIds: string[];
  bookmarkedIds: string[];
  onSelectEntry: (id: string, mode?: 'single' | 'chapter' | 'saga') => void;
  initialChapterId?: string;
}

export const IndexView: React.FC<IndexViewProps> = ({
  activeEntryId,
  readIds,
  bookmarkedIds,
  onSelectEntry,
  initialChapterId,
}) => {
  const [selectedChapterId, setSelectedChapterId] = useState<string>(
    initialChapterId || 'all'
  );

  const visibleChapters =
    selectedChapterId === 'all'
      ? CHAPTERS
      : CHAPTERS.filter((c) => c.id === selectedChapterId);

  return (
    <div className="app-scroll h-full w-full px-4 py-4 md:px-8 md:py-6">
      <div className="max-w-5xl mx-auto space-y-5 pb-8">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div className="flex flex-col gap-1.5">
            <h1 className="text-2xl font-extrabold" style={{ color: 'var(--emerald)' }}>
              الفهرس الهرمي الكامل للموسوعة
            </h1>
            <p className="text-sm" style={{ color: 'var(--text-secondary)' }}>
              تصفح جميع الفصول والفروع والقصص والخلافات والمعارك والوثائق مرتبةً من الأقدم إلى الأحدث.
            </p>
          </div>

          <button
            type="button"
            onClick={() => onSelectEntry(ALL_ENTRIES[0].id, 'saga')}
            className="px-4 py-2.5 rounded-xl text-xs font-extrabold text-white flex items-center gap-2 shrink-0 self-start"
            style={{ backgroundColor: 'var(--emerald)' }}
          >
            <UiIcon type="play" className="w-4 h-4" />
            <span>السرد المتصل للموسوعة كاملة ({ALL_ENTRIES.length})</span>
          </button>
        </div>

        {/* Chapter Filter Pills */}
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => setSelectedChapterId('all')}
            className="px-3.5 py-2 rounded-xl text-xs font-bold border"
            style={{
              backgroundColor:
                selectedChapterId === 'all' ? 'var(--emerald)' : 'var(--bg-card)',
              borderColor:
                selectedChapterId === 'all' ? 'var(--emerald)' : 'var(--border-subtle)',
              color: selectedChapterId === 'all' ? '#FFFFFF' : 'var(--text-primary)',
            }}
          >
            جميع الفصول (4)
          </button>
          {CHAPTERS.map((ch) => (
            <button
              key={ch.id}
              type="button"
              onClick={() => setSelectedChapterId(ch.id)}
              className="px-3.5 py-2 rounded-xl text-xs font-bold border flex items-center gap-1.5"
              style={{
                backgroundColor:
                  selectedChapterId === ch.id ? 'var(--emerald)' : 'var(--bg-card)',
                borderColor:
                  selectedChapterId === ch.id ? 'var(--emerald)' : 'var(--border-subtle)',
                color: selectedChapterId === ch.id ? '#FFFFFF' : 'var(--text-primary)',
              }}
            >
              <TopicIcon name={ch.icon} className="w-3.5 h-3.5" />
              <span>
                الفصل {ch.number}: {ch.shortTitle}
              </span>
            </button>
          ))}
        </div>

        {/* Hierarchical Chapters -> Branches -> Entries */}
        <div className="space-y-6">
          {visibleChapters.map((chapter) => {
            const chapterEntries = getEntriesByChapter(chapter.id);
            return (
              <section key={chapter.id} className="card-gold rounded-2xl p-4 md:p-6 space-y-4">
                <div className="flex items-start justify-between gap-3 flex-wrap">
                  <div className="flex items-start gap-3">
                    <div
                      className="w-11 h-11 rounded-xl flex items-center justify-center text-white shrink-0"
                      style={{ backgroundColor: 'var(--emerald)' }}
                    >
                      <TopicIcon name={chapter.icon} className="w-6 h-6" />
                    </div>
                    <div>
                      <span className="text-xs font-bold" style={{ color: 'var(--gold)' }}>
                        الفصل {chapter.number}
                      </span>
                      <h2 className="text-lg md:text-xl font-extrabold">{chapter.title}</h2>
                      <p className="text-xs md:text-sm mt-0.5" style={{ color: 'var(--text-secondary)' }}>
                        {chapter.subtitle}
                      </p>
                    </div>
                  </div>

                  {chapterEntries.length > 0 && (
                    <button
                      type="button"
                      onClick={() => onSelectEntry(chapterEntries[0].id, 'chapter')}
                      className="px-3 py-1.5 rounded-xl text-xs font-extrabold border flex items-center gap-1.5 shrink-0"
                      style={{
                        backgroundColor: 'var(--bg-accent-soft)',
                        borderColor: 'var(--emerald)',
                        color: 'var(--emerald)',
                      }}
                    >
                      <UiIcon type="play" className="w-3.5 h-3.5" />
                      <span>قراءة الفصل متصلاً ({chapterEntries.length})</span>
                    </button>
                  )}
                </div>

                <div className="space-y-4">
                  {chapter.branches.map((branch, bIdx) => {
                    const items = getEntriesByBranch(branch.id);
                    return (
                      <div
                        key={branch.id}
                        className="rounded-xl p-3.5 md:p-4 border space-y-3"
                        style={{
                          backgroundColor: 'var(--bg-page)',
                          borderColor: 'var(--border-subtle)',
                        }}
                      >
                        <div className="flex items-center justify-between gap-2 flex-wrap">
                          <div className="flex items-center gap-2">
                            <TopicIcon name={branch.icon} className="w-4 h-4 shrink-0" />
                            <h3 className="text-sm md:text-base font-extrabold" style={{ color: 'var(--lapis)' }}>
                              فرع {bIdx + 1} — {branch.title}
                            </h3>
                          </div>
                          <span
                            className="text-[11px] font-bold px-2.5 py-0.5 rounded-full"
                            style={{ backgroundColor: 'var(--bg-elevated)', color: 'var(--gold)' }}
                          >
                            {branch.period} ({items.length})
                          </span>
                        </div>

                        <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                          {items.map((item) => {
                            const isRead = readIds.includes(item.id);
                            const isSaved = bookmarkedIds.includes(item.id);
                            const isCurrent = activeEntryId === item.id;
                            return (
                              <button
                                key={item.id}
                                type="button"
                                onClick={() => onSelectEntry(item.id, 'chapter')}
                                className="rounded-xl p-3 text-right border flex items-start gap-3 transition-colors"
                                style={{
                                  backgroundColor: isCurrent
                                    ? 'var(--bg-accent-soft)'
                                    : 'var(--bg-card)',
                                  borderColor: isCurrent
                                    ? 'var(--emerald)'
                                    : 'var(--border-subtle)',
                                }}
                              >
                                <span
                                  className="w-8 h-8 rounded-lg flex items-center justify-center shrink-0 mt-0.5"
                                  style={{
                                    backgroundColor: 'var(--bg-elevated)',
                                    color: 'var(--emerald)',
                                  }}
                                >
                                  <TopicIcon name={item.icon} className="w-4 h-4" />
                                </span>
                                <div className="min-w-0 flex-1">
                                  <div className="flex items-center justify-between gap-2">
                                    <p className="text-sm font-bold leading-snug">{item.title}</p>
                                    <div className="flex items-center gap-1 shrink-0">
                                      {isSaved && (
                                        <span style={{ color: 'var(--gold)' }} title="في المفضلة">
                                          <UiIcon type="bookmark" className="w-3.5 h-3.5" />
                                        </span>
                                      )}
                                      {isRead && (
                                        <span style={{ color: 'var(--emerald)' }} title="تمت القراءة">
                                          <UiIcon type="check" className="w-3.5 h-3.5" />
                                        </span>
                                      )}
                                    </div>
                                  </div>
                                  <p className="text-xs mt-1" style={{ color: 'var(--text-muted)' }}>
                                    {item.hijriDate} • {CATEGORY_LABELS[item.category]}
                                  </p>
                                </div>
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </section>
            );
          })}
        </div>
      </div>
    </div>
  );
};
