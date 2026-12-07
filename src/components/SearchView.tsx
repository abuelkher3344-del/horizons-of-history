import React, { useMemo, useState } from 'react';
import { ALL_ENTRIES, CATEGORY_LABELS, searchEncyclopedia } from '../data';
import { EntryCategory } from '../types/encyclopedia';
import { TopicIcon, UiIcon } from './Icons';

interface SearchViewProps {
  onSelectEntry: (id: string) => void;
}

const SUGGESTIONS = [
  'صلاح الدين',
  'عمر بن عبد العزيز',
  'حطين',
  'عام الجماعة',
  'هارون الرشيد',
  'الملك الكامل',
  'شجرة الدر',
  'كربلاء',
  'معاهدة يافا',
  'المأمون',
];

export const SearchView: React.FC<SearchViewProps> = ({ onSelectEntry }) => {
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState<EntryCategory | 'all'>('all');

  const results = useMemo(
    () => searchEncyclopedia(query, category),
    [query, category]
  );

  return (
    <div className="app-scroll h-full w-full px-4 py-4 md:px-8 md:py-6">
      <div className="max-w-4xl mx-auto space-y-5 pb-8">
        <div>
          <h1 className="text-2xl font-extrabold" style={{ color: 'var(--emerald)' }}>
            البحث الشامل والفوري في الموسوعة
          </h1>
          <p className="text-sm mt-1" style={{ color: 'var(--text-secondary)' }}>
            ابحث في {ALL_ENTRIES.length} موضوعاً: الخلفاء، السلاطين، القادة، الخلافات، المعارك، التواريخ، والوثائق والأدلة.
          </p>
        </div>

        {/* Search Input */}
        <div className="card-gold rounded-2xl p-3 flex items-center gap-2.5">
          <span style={{ color: 'var(--emerald)' }}>
            <UiIcon type="search" className="w-5 h-5" />
          </span>
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="اكتب اسم خليفة أو سلطان أو معركة أو وثيقة أو تاريخ..."
            className="w-full bg-transparent outline-none text-base font-semibold"
            style={{ color: 'var(--text-primary)' }}
            autoFocus
          />
          {query && (
            <button
              type="button"
              onClick={() => setQuery('')}
              className="text-xs font-bold px-2.5 py-1 rounded-lg"
              style={{ backgroundColor: 'var(--bg-elevated)', color: 'var(--text-secondary)' }}
            >
              مسح
            </button>
          )}
        </div>

        {/* Category Filters */}
        <div className="flex flex-wrap gap-2">
          {(
            [
              ['all', 'الكل'],
              ['ruler', 'الخلفاء والسلاطين'],
              ['conflict', 'الخلافات والفتن'],
              ['battle', 'المعارك والفتوحات'],
              ['document', 'الوثائق والمواثيق'],
            ] as [EntryCategory | 'all', string][]
          ).map(([key, label]) => (
            <button
              key={key}
              type="button"
              onClick={() => setCategory(key)}
              className="px-3 py-1.5 rounded-xl text-xs font-bold border"
              style={{
                backgroundColor: category === key ? 'var(--emerald)' : 'var(--bg-card)',
                borderColor: category === key ? 'var(--emerald)' : 'var(--border-subtle)',
                color: category === key ? '#FFFFFF' : 'var(--text-secondary)',
              }}
            >
              {label}
            </button>
          ))}
        </div>

        {/* Suggestions when empty */}
        {!query.trim() ? (
          <div className="card-heritage rounded-2xl p-5 space-y-3">
            <h2 className="text-sm font-extrabold" style={{ color: 'var(--gold)' }}>
              اقتراحات بحث سريعة:
            </h2>
            <div className="flex flex-wrap gap-2">
              {SUGGESTIONS.map((s) => (
                <button
                  key={s}
                  type="button"
                  onClick={() => setQuery(s)}
                  className="px-3 py-1.5 rounded-xl text-xs font-bold border"
                  style={{
                    backgroundColor: 'var(--bg-page)',
                    borderColor: 'var(--border-subtle)',
                    color: 'var(--text-primary)',
                  }}
                >
                  {s}
                </button>
              ))}
            </div>
          </div>
        ) : (
          <div className="space-y-3">
            <p className="text-xs font-bold" style={{ color: 'var(--text-muted)' }}>
              عُثر على {results.length} نتيجة مطابقة
            </p>

            {results.length === 0 ? (
              <div className="card-heritage rounded-2xl p-8 text-center space-y-2">
                <p className="text-base font-bold">لم يتم العثور على نتائج مطابقة لـ «{query}»</p>
                <p className="text-xs" style={{ color: 'var(--text-muted)' }}>
                  جرّب البحث بكلمة أقصر مثل: صلاح الدين، حطين، المنصور، معاوية، يافا، أو الرملة.
                </p>
              </div>
            ) : (
              results.map(({ entry }) => (
                <button
                  key={entry.id}
                  type="button"
                  onClick={() => onSelectEntry(entry.id)}
                  className="card-heritage w-full rounded-2xl p-4 text-right flex items-start gap-3.5 hover:border-[var(--border-gold)] transition-colors"
                >
                  <span
                    className="w-10 h-10 rounded-xl flex items-center justify-center shrink-0"
                    style={{ backgroundColor: 'var(--bg-elevated)', color: 'var(--emerald)' }}
                  >
                    <TopicIcon name={entry.icon} className="w-5 h-5" />
                  </span>
                  <div className="min-w-0 flex-1 space-y-1">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span
                        className="text-[11px] font-bold px-2 py-0.5 rounded-full text-white"
                        style={{ backgroundColor: 'var(--emerald)' }}
                      >
                        {CATEGORY_LABELS[entry.category]}
                      </span>
                      <span className="text-xs font-semibold" style={{ color: 'var(--gold)' }}>
                        {entry.hijriDate} • {entry.era}
                      </span>
                    </div>
                    <h3 className="text-base font-extrabold">{entry.title}</h3>
                    <p className="text-xs md:text-sm line-clamp-2" style={{ color: 'var(--text-secondary)' }}>
                      {entry.summary}
                    </p>
                  </div>
                </button>
              ))
            )}
          </div>
        )}
      </div>
    </div>
  );
};
