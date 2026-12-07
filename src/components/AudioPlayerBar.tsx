import React from 'react';
import { SpeechState } from '../hooks/useSpeechReader';
import { UiIcon } from './Icons';

interface AudioPlayerBarProps {
  title: string;
  totalParagraphs: number;
  speech: SpeechState;
  onTogglePlay: () => void;
  onStop: () => void;
  onRateChange: (rate: number) => void;
  onSleepChange: (mins: number | null) => void;
}

const RATES = [0.75, 1, 1.25, 1.5, 1.75];
const SLEEP_OPTIONS: { label: string; value: number | null }[] = [
  { label: 'إيقاف المؤقت', value: null },
  { label: '5 د', value: 5 },
  { label: '15 د', value: 15 },
  { label: '30 د', value: 30 },
];

export const AudioPlayerBar: React.FC<AudioPlayerBarProps> = ({
  title,
  totalParagraphs,
  speech,
  onTogglePlay,
  onStop,
  onRateChange,
  onSleepChange,
}) => {
  const nextRate = () => {
    const idx = RATES.indexOf(speech.rate);
    const next = RATES[(idx + 1) % RATES.length];
    onRateChange(next);
  };

  const cycleSleep = () => {
    const idx = SLEEP_OPTIONS.findIndex((o) => o.value === speech.sleepMinutes);
    const next = SLEEP_OPTIONS[(idx + 1) % SLEEP_OPTIONS.length];
    onSleepChange(next.value);
  };

  const formatRemaining = (sec: number) => {
    const m = Math.floor(sec / 60);
    const s = sec % 60;
    return `${m}:${s.toString().padStart(2, '0')}`;
  };

  const progressPercent =
    speech.currentIndex >= 0 && totalParagraphs > 0
      ? Math.round(((speech.currentIndex + 1) / totalParagraphs) * 100)
      : 0;

  return (
    <div
      className="w-full border-t px-3 py-2 flex flex-col gap-1.5 shrink-0"
      style={{
        backgroundColor: 'var(--bg-card)',
        borderColor: 'var(--border-gold)',
      }}
    >
      {/* Thin progress line */}
      <div
        className="w-full h-1 rounded-full overflow-hidden"
        style={{ backgroundColor: 'var(--bg-elevated)' }}
      >
        <div
          className="h-full transition-all duration-200"
          style={{
            width: `${progressPercent}%`,
            backgroundColor: 'var(--emerald)',
          }}
        />
      </div>

      <div className="flex items-center justify-between gap-2 flex-wrap">
        <div className="flex items-center gap-2 min-w-0 flex-1">
          <button
            type="button"
            onClick={onTogglePlay}
            disabled={!speech.supported}
            aria-label={speech.isPlaying && !speech.isPaused ? 'إيقاف مؤقت' : 'تشغيل الاستماع الصوتي'}
            className="w-9 h-9 rounded-full flex items-center justify-center text-white shrink-0 transition-transform active:scale-95 disabled:opacity-40"
            style={{ backgroundColor: 'var(--emerald)' }}
          >
            <UiIcon type={speech.isPlaying && !speech.isPaused ? 'pause' : 'play'} className="w-4 h-4" />
          </button>

          {speech.isPlaying && (
            <button
              type="button"
              onClick={onStop}
              aria-label="إيقاف القراءة الصوتية"
              className="w-8 h-8 rounded-full flex items-center justify-center border shrink-0"
              style={{
                borderColor: 'var(--border-subtle)',
                color: 'var(--text-secondary)',
              }}
            >
              <UiIcon type="stop" className="w-3.5 h-3.5" />
            </button>
          )}

          <div className="min-w-0 flex-1">
            <p className="text-xs font-bold truncate" style={{ color: 'var(--text-primary)' }}>
              {speech.isPlaying
                ? `يقرأ الفقرة ${speech.currentIndex + 1} من ${totalParagraphs} — ${title}`
                : `استماع صوتي متزامن — ${title}`}
            </p>
            {!speech.supported ? (
              <p className="text-[11px]" style={{ color: 'var(--gold)' }}>
                القراءة الصوتية غير مدعومة في هذا المتصفح
              </p>
            ) : !speech.hasArabicVoice ? (
              <p className="text-[11px]" style={{ color: 'var(--text-muted)' }}>
                سيتم استخدام محرك النطق الافتراضي للجهاز
              </p>
            ) : (
              <p className="text-[11px]" style={{ color: 'var(--text-muted)' }}>
                اضغط أي فقرة في النص لبدء القراءة المتزامنة منها
              </p>
            )}
          </div>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={nextRate}
            className="px-2.5 py-1 rounded-lg text-xs font-bold border"
            style={{
              backgroundColor: 'var(--bg-elevated)',
              borderColor: 'var(--border-subtle)',
              color: 'var(--text-primary)',
            }}
            title="تغيير سرعة القراءة الصوتية"
          >
            {speech.rate}x
          </button>

          <button
            type="button"
            onClick={cycleSleep}
            className="px-2.5 py-1 rounded-lg text-xs font-bold border flex items-center gap-1"
            style={{
              backgroundColor: speech.sleepMinutes ? 'var(--bg-accent-soft)' : 'var(--bg-elevated)',
              borderColor: speech.sleepMinutes ? 'var(--emerald)' : 'var(--border-subtle)',
              color: speech.sleepMinutes ? 'var(--emerald)' : 'var(--text-secondary)',
            }}
            title="مؤقت النوم"
          >
            <UiIcon type="clock" className="w-3.5 h-3.5" />
            <span>
              {speech.sleepRemainingSec !== null
                ? formatRemaining(speech.sleepRemainingSec)
                : 'مؤقت'}
            </span>
          </button>
        </div>
      </div>
    </div>
  );
};
