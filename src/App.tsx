import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ALL_ENTRIES,
  CATEGORY_LABELS,
  CHAPTERS,
  ENTRY_MAP,
  getEntriesByChapter,
} from './data';
import { ReaderSettings, ReadingProgress, ThemeMode } from './types/encyclopedia';
import {
  getOfflineStatus,
  OfflineStatus,
  saveAllEntriesOffline,
} from './utils/offlineDb';
import { ArticleView, ReadingFlowMode } from './components/ArticleView';
import { IndexView } from './components/IndexView';
import { SearchView } from './components/SearchView';
import { TopicIcon, UiIcon } from './components/Icons';

type TabMode = 'home' | 'index' | 'search' | 'bookmarks' | 'article';

const SETTINGS_KEY = 'horizons_history_settings_v1';
const PROGRESS_KEY = 'horizons_history_progress_v1';

const DEFAULT_SETTINGS: ReaderSettings = {
  theme: 'heritage',
  fontSize: 20,
  lineHeight: 2.0,
  speechRate: 1,
};

const DEFAULT_PROGRESS: ReadingProgress = {
  lastEntryId: 'hasan-year-of-unity',
  lastParagraphIndex: 0,
  updatedAt: Date.now(),
  readEntryIds: [],
  bookmarkedIds: [],
};

const THEME_OPTIONS: { id: ThemeMode; label: string; dot: string }[] = [
  { id: 'heritage', label: 'تراثي', dot: '#065F46' },
  { id: 'sepia', label: 'مخطوط', dot: '#B88B35' },
  { id: 'night', label: 'ليلي', dot: '#0B131E' },
];

export default function App() {
  const [settings, setSettings] = useState<ReaderSettings>(() => {
    try {
      const raw = localStorage.getItem(SETTINGS_KEY);
      return raw ? { ...DEFAULT_SETTINGS, ...JSON.parse(raw) } : DEFAULT_SETTINGS;
    } catch {
      return DEFAULT_SETTINGS;
    }
  });

  const [progress, setProgress] = useState<ReadingProgress>(() => {
    try {
      const raw = localStorage.getItem(PROGRESS_KEY);
      return raw ? { ...DEFAULT_PROGRESS, ...JSON.parse(raw) } : DEFAULT_PROGRESS;
    } catch {
      return DEFAULT_PROGRESS;
    }
  });

  const [activeTab, setActiveTab] = useState<TabMode>('home');
  const [readingFlowMode, setReadingFlowMode] = useState<ReadingFlowMode>('chapter');
  const [activeEntryId, setActiveEntryId] = useState<string>(
    progress.lastEntryId || ALL_ENTRIES[0].id
  );
  const [indexChapterFilter, setIndexChapterFilter] = useState<string>('all');
  const [offlineStatus, setOfflineStatus] = useState<OfflineStatus>({
    savedCount: 0,
    savedAt: null,
    sizeKb: 0,
  });
  const [savingOffline, setSavingOffline] = useState(false);

  // Sync theme to document root & meta theme-color
  useEffect(() => {
    document.documentElement.setAttribute('data-theme', settings.theme);
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) {
      meta.setAttribute(
        'content',
        settings.theme === 'night'
          ? '#0B131E'
          : settings.theme === 'sepia'
            ? '#F3E9D2'
            : '#065F46'
      );
    }
    try {
      localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
    } catch {
      // ignore storage quota errors
    }
  }, [settings]);

  useEffect(() => {
    try {
      localStorage.setItem(PROGRESS_KEY, JSON.stringify(progress));
    } catch {
      // ignore
    }
  }, [progress]);

  useEffect(() => {
    getOfflineStatus().then(setOfflineStatus);
  }, []);

  const updateSettings = useCallback((patch: Partial<ReaderSettings>) => {
    setSettings((prev) => ({ ...prev, ...patch }));
  }, []);

  const cycleTheme = useCallback(() => {
    const order: ThemeMode[] = ['heritage', 'sepia', 'night'];
    const idx = order.indexOf(settings.theme);
    updateSettings({ theme: order[(idx + 1) % order.length] });
  }, [settings.theme, updateSettings]);

  const openEntry = useCallback((id: string, mode?: ReadingFlowMode) => {
    if (!ENTRY_MAP[id]) return;
    if (mode) {
      setReadingFlowMode(mode);
    }
    setActiveEntryId(id);
    setActiveTab('article');
    setProgress((prev) => ({
      ...prev,
      lastEntryId: id,
      updatedAt: Date.now(),
      readEntryIds: prev.readEntryIds.includes(id)
        ? prev.readEntryIds
        : [...prev.readEntryIds, id],
    }));
  }, []);

  const handleVisibleEntryChange = useCallback((id: string) => {
    if (!ENTRY_MAP[id]) return;
    setActiveEntryId(id);
    setProgress((prev) => ({
      ...prev,
      lastEntryId: id,
      updatedAt: Date.now(),
      readEntryIds: prev.readEntryIds.includes(id)
        ? prev.readEntryIds
        : [...prev.readEntryIds, id],
    }));
  }, []);

  const handleSaveParagraphPosition = useCallback(
    (entryId: string, paragraphIndex: number) => {
      setProgress((prev) => ({
        ...prev,
        lastEntryId: entryId,
        lastParagraphIndex: paragraphIndex,
        updatedAt: Date.now(),
      }));
    },
    []
  );

  const toggleBookmark = useCallback((id: string) => {
    setProgress((prev) => ({
      ...prev,
      bookmarkedIds: prev.bookmarkedIds.includes(id)
        ? prev.bookmarkedIds.filter((b) => b !== id)
        : [...prev.bookmarkedIds, id],
    }));
  }, []);

  const handleSaveOffline = useCallback(async () => {
    setSavingOffline(true);
    try {
      const status = await saveAllEntriesOffline(ALL_ENTRIES);
      setOfflineStatus(status);
    } finally {
      setSavingOffline(false);
    }
  }, []);

  const activeEntry = useMemo(
    () => ENTRY_MAP[activeEntryId] || ALL_ENTRIES[0],
    [activeEntryId]
  );

  const lastEntry = useMemo(
    () => ENTRY_MAP[progress.lastEntryId] || ALL_ENTRIES[0],
    [progress.lastEntryId]
  );

  const bookmarkedEntries = useMemo(
    () =>
      progress.bookmarkedIds
        .map((id) => ENTRY_MAP[id])
        .filter((e): e is NonNullable<typeof e> => Boolean(e)),
    [progress.bookmarkedIds]
  );

  const openChapterInIndex = (chapterId: string) => {
    setIndexChapterFilter(chapterId);
    setActiveTab('index');
  };

  return (
    <div className="w-full h-[100dvh] flex overflow-hidden">
      {/* Desktop & Tablet Sidebar */}
      <aside
        className="hidden lg:flex lg:w-72 xl:w-80 flex-col border-l shrink-0 h-full"
        style={{
          backgroundColor: 'var(--bg-card)',
          borderColor: 'var(--border-subtle)',
        }}
      >
        {/* Brand Header */}
        <div
          className="p-5 border-b space-y-2"
          style={{
            backgroundColor: 'var(--emerald)',
            borderColor: 'var(--border-gold)',
            color: '#FFFFFF',
          }}
        >
          <div className="flex items-center gap-2.5">
            <span
              className="w-10 h-10 rounded-xl flex items-center justify-center shrink-0"
              style={{ backgroundColor: 'rgba(255,255,255,0.14)', color: '#FDE68A' }}
            >
              <TopicIcon name="fortress" className="w-6 h-6" />
            </span>
            <div className="min-w-0">
              <h1 className="text-base font-extrabold leading-tight">
                موسوعة آفاق التاريخ
              </h1>
              <p className="text-[11px] opacity-90">
                الخلافات، الملوك، والأيوبيون
              </p>
            </div>
          </div>
        </div>

        {/* Main Nav Links */}
        <nav className="p-3 space-y-1 border-b" style={{ borderColor: 'var(--border-subtle)' }}>
          {(
            [
              ['home', 'الرئيسية', 'home'],
              ['index', 'الفهرس الهرمي الكامل', 'index'],
              ['search', 'البحث الشامل', 'search'],
              ['bookmarks', `المفضلة (${bookmarkedEntries.length})`, 'bookmark'],
            ] as const
          ).map(([tab, label, icon]) => {
            const active = activeTab === tab;
            return (
              <button
                key={tab}
                type="button"
                onClick={() => {
                  if (tab === 'index') setIndexChapterFilter('all');
                  setActiveTab(tab);
                }}
                className="w-full px-3.5 py-2.5 rounded-xl text-sm font-bold flex items-center gap-2.5 transition-colors"
                style={{
                  backgroundColor: active ? 'var(--bg-accent-soft)' : 'transparent',
                  color: active ? 'var(--emerald)' : 'var(--text-secondary)',
                }}
              >
                <UiIcon type={icon} className="w-4 h-4 shrink-0" />
                <span>{label}</span>
              </button>
            );
          })}
        </nav>

        {/* Chapters Quick Tree */}
        <div className="app-scroll flex-1 p-3 space-y-2">
          <p className="px-2 text-[11px] font-extrabold" style={{ color: 'var(--text-muted)' }}>
            فصول الموسوعة (4 فصول)
          </p>
          {CHAPTERS.map((ch) => {
            const count = getEntriesByChapter(ch.id).length;
            return (
              <button
                key={ch.id}
                type="button"
                onClick={() => openChapterInIndex(ch.id)}
                className="w-full p-2.5 rounded-xl text-right border flex items-center gap-2.5 transition-colors"
                style={{
                  backgroundColor: 'var(--bg-page)',
                  borderColor: 'var(--border-subtle)',
                }}
              >
                <span
                  className="w-8 h-8 rounded-lg flex items-center justify-center shrink-0"
                  style={{ backgroundColor: 'var(--bg-elevated)', color: 'var(--emerald)' }}
                >
                  <TopicIcon name={ch.icon} className="w-4 h-4" />
                </span>
                <div className="min-w-0 flex-1">
                  <p className="text-xs font-extrabold truncate">
                    {ch.number}. {ch.shortTitle}
                  </p>
                  <p className="text-[11px]" style={{ color: 'var(--text-muted)' }}>
                    {ch.branches.length} فروع • {count} موضوعاً
                  </p>
                </div>
              </button>
            );
          })}
        </div>

        {/* Footer Controls: Theme + Offline */}
        <div
          className="p-3 border-t space-y-2.5"
          style={{ borderColor: 'var(--border-subtle)' }}
        >
          <div className="grid grid-cols-3 gap-1.5">
            {THEME_OPTIONS.map((t) => {
              const selected = settings.theme === t.id;
              return (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => updateSettings({ theme: t.id })}
                  className="py-1.5 px-2 rounded-lg text-xs font-bold border flex items-center justify-center gap-1"
                  style={{
                    backgroundColor: selected ? 'var(--bg-accent-soft)' : 'var(--bg-page)',
                    borderColor: selected ? 'var(--emerald)' : 'var(--border-subtle)',
                    color: selected ? 'var(--emerald)' : 'var(--text-secondary)',
                  }}
                >
                  <span
                    className="w-2.5 h-2.5 rounded-full inline-block"
                    style={{ backgroundColor: t.dot }}
                  />
                  <span>{t.label}</span>
                </button>
              );
            })}
          </div>

          <button
            type="button"
            onClick={handleSaveOffline}
            disabled={savingOffline}
            className="w-full py-2 px-3 rounded-xl text-xs font-extrabold text-white flex items-center justify-center gap-2"
            style={{ backgroundColor: 'var(--emerald)' }}
          >
            <UiIcon type={offlineStatus.savedCount > 0 ? 'check' : 'offline'} className="w-4 h-4" />
            <span>
              {savingOffline
                ? 'جاري الحفظ أوفلاين...'
                : offlineStatus.savedCount > 0
                  ? `محفوظ أوفلاين (${offlineStatus.savedCount} موضوع • ${offlineStatus.sizeKb} ك.ب)`
                  : 'حفظ الموسوعة كاملة أوفلاين'}
            </span>
          </button>
        </div>
      </aside>

      {/* Main Content Column */}
      <div className="flex-1 flex flex-col min-w-0 h-full">
        {/* Top Bar (Compact on Desktop, Essential on Mobile) */}
        <header
          className="w-full px-3 py-2.5 md:px-6 border-b flex items-center justify-between gap-2 shrink-0"
          style={{
            backgroundColor: 'var(--bg-card)',
            borderColor: 'var(--border-subtle)',
          }}
        >
          <div className="flex items-center gap-2 min-w-0">
            {activeTab === 'article' ? (
              <button
                type="button"
                onClick={() => setActiveTab('index')}
                className="px-2.5 py-1.5 rounded-xl text-xs font-bold border flex items-center gap-1 shrink-0"
                style={{
                  backgroundColor: 'var(--bg-elevated)',
                  borderColor: 'var(--border-subtle)',
                  color: 'var(--text-primary)',
                }}
              >
                <UiIcon type="chevronRight" className="w-4 h-4" />
                <span>الفهرس</span>
              </button>
            ) : (
              <span
                className="lg:hidden w-8 h-8 rounded-lg flex items-center justify-center text-white shrink-0"
                style={{ backgroundColor: 'var(--emerald)' }}
              >
                <TopicIcon name="fortress" className="w-4 h-4" />
              </span>
            )}
            <span className="text-sm md:text-base font-extrabold truncate">
              {activeTab === 'article'
                ? activeEntry.title
                : 'موسوعة آفاق التاريخ: الخلافات، الملوك، والأيوبيون'}
            </span>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={handleSaveOffline}
              disabled={savingOffline}
              className="lg:hidden px-2.5 py-1.5 rounded-xl text-xs font-bold border flex items-center gap-1"
              style={{
                backgroundColor:
                  offlineStatus.savedCount > 0 ? 'var(--bg-accent-soft)' : 'var(--bg-elevated)',
                borderColor:
                  offlineStatus.savedCount > 0 ? 'var(--emerald)' : 'var(--border-subtle)',
                color:
                  offlineStatus.savedCount > 0 ? 'var(--emerald)' : 'var(--text-primary)',
              }}
              title="حفظ الموسوعة أوفلاين في IndexedDB"
            >
              <UiIcon type={offlineStatus.savedCount > 0 ? 'check' : 'offline'} className="w-3.5 h-3.5" />
              <span>{offlineStatus.savedCount > 0 ? 'أوفلاين' : 'حفظ'}</span>
            </button>

            <button
              type="button"
              onClick={cycleTheme}
              className="px-2.5 py-1.5 rounded-xl text-xs font-bold border flex items-center gap-1.5"
              style={{
                backgroundColor: 'var(--bg-elevated)',
                borderColor: 'var(--border-gold)',
                color: 'var(--text-primary)',
              }}
              title="تبديل وضع الألوان (تراثي / مخطوط / ليلي)"
            >
              <UiIcon type="theme" className="w-3.5 h-3.5" />
              <span>
                {settings.theme === 'heritage'
                  ? 'تراثي'
                  : settings.theme === 'sepia'
                    ? 'مخطوط'
                    : 'ليلي'}
              </span>
            </button>
          </div>
        </header>

        {/* Active View Area */}
        <main className="flex-1 min-h-0 w-full overflow-hidden">
          {activeTab === 'home' && (
            <div className="app-scroll h-full w-full px-4 py-4 md:px-8 md:py-6">
              <div className="max-w-5xl mx-auto space-y-6 pb-8">
                {/* Hero Card */}
                <section
                  className="rounded-2xl p-6 md:p-8 text-white space-y-4 border"
                  style={{
                    backgroundColor: '#065F46',
                    borderColor: '#C89D3C',
                  }}
                >
                  <div className="flex items-center gap-2 text-xs font-bold" style={{ color: '#FDE68A' }}>
                    <TopicIcon name="fortress" className="w-4 h-4" />
                    <span>موسوعة تاريخية عربية شاملة وموثقة بالأدلة والمواثيق</span>
                  </div>
                  <h2 className="text-2xl md:text-3xl font-extrabold leading-snug">
                    موسوعة آفاق التاريخ: الخلافات، الملوك، والأيوبيون
                  </h2>
                  <p className="text-sm md:text-base opacity-95 max-w-3xl leading-relaxed">
                    رحلة سردية موثّقة تبدأ من ما بعد سيدنا علي بن أبي طالب رضي الله عنه وعام الجماعة،
                    مروراً بخلافات وفتن وخلفاء العصرين الأموي والعباسي، وصولاً إلى صلاح الدين الأيوبي
                    وكل سلاطين وحكام البيت الأيوبي بعده حتى نهاية الدولة — مقروءة ومسموعة وتعمل أوفلاين.
                  </p>

                  <div className="flex flex-wrap gap-2.5 pt-1">
                    <button
                      type="button"
                      onClick={() => openEntry(lastEntry.id, 'chapter')}
                      className="px-4 py-2.5 rounded-xl text-sm font-extrabold flex items-center gap-2"
                      style={{ backgroundColor: '#C89D3C', color: '#0F172A' }}
                    >
                      <UiIcon type="play" className="w-4 h-4" />
                      <span>
                        {progress.readEntryIds.length > 0
                          ? `متابعة القراءة المتصلة: ${lastEntry.title.split('—')[0].trim()}`
                          : 'ابدأ القراءة المتصلة من عام الجماعة'}
                      </span>
                    </button>

                    <button
                      type="button"
                      onClick={() => openEntry(ALL_ENTRIES[0].id, 'saga')}
                      className="px-4 py-2.5 rounded-xl text-sm font-bold border border-white/30 flex items-center gap-2"
                      style={{ backgroundColor: 'rgba(255,255,255,0.16)' }}
                    >
                      <TopicIcon name="scroll" className="w-4 h-4" />
                      <span>السرد الكامل للموسوعة (52 موضوعاً)</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => setActiveTab('search')}
                      className="px-4 py-2.5 rounded-xl text-sm font-bold border border-white/30 flex items-center gap-2"
                      style={{ backgroundColor: 'rgba(255,255,255,0.12)' }}
                    >
                      <UiIcon type="search" className="w-4 h-4" />
                      <span>بحث شامل وفوري</span>
                    </button>

                    <button
                      type="button"
                      onClick={handleSaveOffline}
                      disabled={savingOffline}
                      className="px-4 py-2.5 rounded-xl text-sm font-bold border border-white/30 flex items-center gap-2"
                      style={{ backgroundColor: 'rgba(255,255,255,0.12)' }}
                    >
                      <UiIcon type={offlineStatus.savedCount > 0 ? 'check' : 'offline'} className="w-4 h-4" />
                      <span>
                        {offlineStatus.savedCount > 0
                          ? `جاهز أوفلاين (${offlineStatus.savedCount} موضوع)`
                          : 'حفظ أوفلاين'}
                      </span>
                    </button>
                  </div>
                </section>

                {/* Quick Metrics */}
                <section className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                  {[
                    { label: 'الفصول الرئيسية', value: `${CHAPTERS.length} فصول`, color: 'var(--emerald)' },
                    { label: 'الموضوعات والوثائق', value: `${ALL_ENTRIES.length} موضوعاً`, color: 'var(--gold)' },
                    { label: 'تمت قراءتها', value: `${progress.readEntryIds.length} / ${ALL_ENTRIES.length}`, color: 'var(--lapis)' },
                    { label: 'الحفظ أوفلاين', value: offlineStatus.savedCount > 0 ? 'مفعّل' : 'جاهز للتفعيل', color: 'var(--emerald)' },
                  ].map((stat) => (
                    <div key={stat.label} className="card-heritage rounded-xl p-3.5 text-center">
                      <p className="text-lg font-extrabold" style={{ color: stat.color }}>
                        {stat.value}
                      </p>
                      <p className="text-xs font-semibold mt-0.5" style={{ color: 'var(--text-muted)' }}>
                        {stat.label}
                      </p>
                    </div>
                  ))}
                </section>

                {/* 4 Main Chapters Grid */}
                <section className="space-y-3">
                  <h3 className="text-lg font-extrabold" style={{ color: 'var(--emerald)' }}>
                    فصول الموسوعة الأربعة
                  </h3>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    {CHAPTERS.map((ch) => {
                      const entries = getEntriesByChapter(ch.id);
                      return (
                        <button
                          key={ch.id}
                          type="button"
                          onClick={() => openChapterInIndex(ch.id)}
                          className="card-gold rounded-2xl p-5 text-right space-y-2.5 hover:opacity-95 transition-opacity"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span
                              className="w-10 h-10 rounded-xl flex items-center justify-center text-white"
                              style={{ backgroundColor: ch.accentColor }}
                            >
                              <TopicIcon name={ch.icon} className="w-5 h-5" />
                            </span>
                            <span
                              className="text-xs font-bold px-2.5 py-1 rounded-full"
                              style={{ backgroundColor: 'var(--bg-elevated)', color: 'var(--gold)' }}
                            >
                              {ch.branches.length} فروع • {entries.length} موضوعاً
                            </span>
                          </div>
                          <h4 className="text-base md:text-lg font-extrabold leading-snug">
                            الفصل {ch.number}: {ch.title}
                          </h4>
                          <p className="text-xs md:text-sm" style={{ color: 'var(--text-secondary)' }}>
                            {ch.subtitle}
                          </p>
                        </button>
                      );
                    })}
                  </div>
                </section>

                {/* Featured Highlights */}
                <section className="space-y-3">
                  <h3 className="text-lg font-extrabold" style={{ color: 'var(--gold)' }}>
                    محطات بارزة للقراءة والاستماع الفوري
                  </h3>
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                    {[
                      'hasan-year-of-unity',
                      'ruler-umar-ibn-abdulaziz',
                      'ruler-rashid',
                      'ruler-saladin',
                      'battle-hattin',
                      'ruler-end-ayyubids',
                    ]
                      .map((id) => ENTRY_MAP[id])
                      .filter(Boolean)
                      .map((item) => (
                        <button
                          key={item.id}
                          type="button"
                          onClick={() => openEntry(item.id)}
                          className="card-heritage rounded-xl p-4 text-right space-y-1.5 hover:border-[var(--border-gold)] transition-colors"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-[11px] font-bold" style={{ color: 'var(--emerald)' }}>
                              {CATEGORY_LABELS[item.category]}
                            </span>
                            <span className="text-[11px] font-semibold" style={{ color: 'var(--text-muted)' }}>
                              {item.hijriDate}
                            </span>
                          </div>
                          <p className="text-sm font-extrabold leading-snug">{item.title}</p>
                          <p className="text-xs line-clamp-2" style={{ color: 'var(--text-secondary)' }}>
                            {item.summary}
                          </p>
                        </button>
                      ))}
                  </div>
                </section>
              </div>
            </div>
          )}

          {activeTab === 'index' && (
            <IndexView
              activeEntryId={activeEntryId}
              readIds={progress.readEntryIds}
              bookmarkedIds={progress.bookmarkedIds}
              onSelectEntry={openEntry}
              initialChapterId={indexChapterFilter}
            />
          )}

          {activeTab === 'search' && <SearchView onSelectEntry={openEntry} />}

          {activeTab === 'bookmarks' && (
            <div className="app-scroll h-full w-full px-4 py-4 md:px-8 md:py-6">
              <div className="max-w-4xl mx-auto space-y-5 pb-8">
                <h1 className="text-2xl font-extrabold" style={{ color: 'var(--emerald)' }}>
                  المفضلة وآخر موضع قراءة
                </h1>

                <div className="card-gold rounded-2xl p-4 flex items-center justify-between gap-3 flex-wrap">
                  <div>
                    <span className="text-xs font-bold" style={{ color: 'var(--gold)' }}>
                      آخر موضع قراءة محفوظ تلقائياً
                    </span>
                    <p className="text-base font-extrabold mt-0.5">{lastEntry.title}</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => openEntry(lastEntry.id)}
                    className="px-4 py-2 rounded-xl text-xs font-bold text-white"
                    style={{ backgroundColor: 'var(--emerald)' }}
                  >
                    متابعة القراءة
                  </button>
                </div>

                {bookmarkedEntries.length === 0 ? (
                  <div className="card-heritage rounded-2xl p-8 text-center space-y-2">
                    <p className="text-base font-bold">قائمة المفضلة فارغة حالياً</p>
                    <p className="text-xs" style={{ color: 'var(--text-muted)' }}>
                      اضغط على زر «حفظ» داخل أي قصة أو خلاف أو معركة أو وثيقة لإضافتها هنا.
                    </p>
                  </div>
                ) : (
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                    {bookmarkedEntries.map((item) => (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => openEntry(item.id)}
                        className="card-heritage rounded-xl p-4 text-right flex items-start gap-3"
                      >
                        <span
                          className="w-9 h-9 rounded-lg flex items-center justify-center shrink-0"
                          style={{ backgroundColor: 'var(--bg-elevated)', color: 'var(--emerald)' }}
                        >
                          <TopicIcon name={item.icon} className="w-5 h-5" />
                        </span>
                        <div className="min-w-0">
                          <p className="text-sm font-extrabold">{item.title}</p>
                          <p className="text-xs mt-1" style={{ color: 'var(--text-muted)' }}>
                            {item.hijriDate} • {CATEGORY_LABELS[item.category]}
                          </p>
                        </div>
                      </button>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}

          {activeTab === 'article' && (
            <ArticleView
              entry={activeEntry}
              settings={settings}
              flowMode={readingFlowMode}
              onChangeFlowMode={setReadingFlowMode}
              bookmarkedIds={progress.bookmarkedIds}
              onToggleBookmark={toggleBookmark}
              onSelectEntry={openEntry}
              onVisibleEntryChange={handleVisibleEntryChange}
              onUpdateSettings={updateSettings}
              onSaveParagraphPosition={handleSaveParagraphPosition}
            />
          )}
        </main>

        {/* Mobile Bottom Navigation Bar */}
        <nav
          aria-label="التنقل السفلي"
          className="lg:hidden w-full border-t grid grid-cols-4 shrink-0"
          style={{
            backgroundColor: 'var(--bg-card)',
            borderColor: 'var(--border-subtle)',
          }}
        >
          {(
            [
              ['home', 'الرئيسية', 'home'],
              ['index', 'الفهرس', 'index'],
              ['search', 'البحث', 'search'],
              ['bookmarks', 'المفضلة', 'bookmark'],
            ] as const
          ).map(([tab, label, icon]) => {
            const active = activeTab === tab;
            return (
              <button
                key={tab}
                type="button"
                onClick={() => {
                  if (tab === 'index') setIndexChapterFilter('all');
                  setActiveTab(tab);
                }}
                className="py-2 flex flex-col items-center justify-center gap-0.5 text-[11px] font-bold"
                style={{
                  color: active ? 'var(--emerald)' : 'var(--text-muted)',
                }}
              >
                <UiIcon type={icon} className="w-5 h-5" />
                <span>{label}</span>
              </button>
            );
          })}
        </nav>
      </div>
    </div>
  );
}
