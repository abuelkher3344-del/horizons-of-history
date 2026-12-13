import React, { useState } from 'react';
import { SpeechState } from '../hooks/useSpeechReader';
import { UiIcon } from './Icons';

interface AudioPlayerBarProps {
  title: string;
  totalParagraphs: number;
  speech: SpeechState;
  onTogglePlay: () => void;
  onRestart: () => void;
  onStop: () => void;
  onRateChange: (rate: number) => void;
  onSleepChange: (mins: number | null) => void;
  onSelectProfile: (profileId: string) => void;
  onSelectVoice: (voiceName: string) => void;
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
  onRestart,
  onStop,
  onRateChange,
  onSleepChange,
  onSelectProfile,
  onSelectVoice,
}) => {
  const [showVoicesPanel, setShowVoicesPanel] = useState(false);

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

  const activeProfile =
    speech.profiles.find((p) => p.id === speech.selectedProfileId) || speech.profiles[0];

  const missingArabicBanner =
    !speech.supported || (speech.voicesChecked && !speech.hasArabicVoice) || Boolean(speech.errorMessage);

  return (
    <div
      className="w-full border-t px-3 py-2 flex flex-col gap-2 shrink-0"
      style={{
        backgroundColor: 'var(--bg-card)',
        borderColor: 'var(--border-gold)',
      }}
    >
      {/* Clear Arabic Banner if device lacks Arabic TTS voices or engine unsupported */}
      {missingArabicBanner && (
        <div
          role="alert"
          className="rounded-xl px-3 py-2 border flex items-start gap-2 text-xs"
          style={{
            backgroundColor: 'var(--bg-highlight)',
            borderColor: 'var(--border-gold)',
            color: 'var(--text-primary)',
          }}
        >
          <span style={{ color: 'var(--gold)' }} className="mt-0.5 shrink-0">
            <UiIcon type="alert" className="w-4 h-4" />
          </span>
          <div className="space-y-0.5 leading-relaxed">
            <p className="font-extrabold" style={{ color: 'var(--gold)' }}>
              {!speech.supported
                ? 'القراءة الصوتية غير مدعومة في هذا المتصفح'
                : 'تنبيه الصوت العربي: لا توجد أصوات عربية مثبتة على الجهاز'}
            </p>
            <p className="text-[11px]" style={{ color: 'var(--text-secondary)' }}>
              {speech.errorMessage ||
                'يرفض التطبيق النطق بأصوات أجنبية للحفاظ على سلامة الفصحى. لتفعيل الاستماع، ثبّت حزمة الصوت العربية (ar-SA / ar-EG) من إعدادات الجهاز ← إمكانية الوصول ← تحويل النص إلى كلام.'}
            </p>
          </div>
        </div>
      )}

      {/* Expandable Narrator Profiles & Detected Arabic Voices Panel */}
      {showVoicesPanel && (
        <div
          className="rounded-xl p-3 border space-y-3"
          style={{
            backgroundColor: 'var(--bg-page)',
            borderColor: 'var(--border-subtle)',
          }}
        >
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-extrabold" style={{ color: 'var(--emerald)' }}>
              شخصيات الراوي العربي والأصوات المتاحة
            </span>
            <span
              className="text-[11px] font-bold px-2 py-0.5 rounded-full"
              style={{ backgroundColor: 'var(--bg-elevated)', color: 'var(--lapis)' }}
            >
              {speech.engine === 'android'
                ? 'محرك أندرويد العربي'
                : speech.engine === 'web'
                  ? 'محرك المتصفح العربي'
                  : 'غير متاح'}
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2">
            {speech.profiles.map((profile) => {
              const selected = profile.id === speech.selectedProfileId;
              return (
                <button
                  key={profile.id}
                  type="button"
                  onClick={() => onSelectProfile(profile.id)}
                  className="p-2 rounded-xl border text-right transition-colors"
                  style={{
                    backgroundColor: selected ? 'var(--bg-accent-soft)' : 'var(--bg-card)',
                    borderColor: selected ? 'var(--emerald)' : 'var(--border-subtle)',
                  }}
                >
                  <p
                    className="text-xs font-extrabold"
                    style={{ color: selected ? 'var(--emerald)' : 'var(--text-primary)' }}
                  >
                    {profile.name}
                  </p>
                  <p className="text-[10px] mt-0.5 leading-snug" style={{ color: 'var(--text-muted)' }}>
                    {profile.subtitle}
                  </p>
                </button>
              );
            })}
          </div>

          {speech.arabicVoices.length > 0 && (
            <div className="space-y-1.5">
              <label
                htmlFor="arabic-voice-select"
                className="block text-[11px] font-bold"
                style={{ color: 'var(--text-secondary)' }}
              >
                الأصوات العربية المكتشفة على جهازك ({speech.arabicVoices.length}):
              </label>
              <select
                id="arabic-voice-select"
                value={speech.selectedVoiceName}
                onChange={(e) => onSelectVoice(e.target.value)}
                className="w-full rounded-lg px-2.5 py-1.5 text-xs font-bold border outline-none"
                style={{
                  backgroundColor: 'var(--bg-card)',
                  borderColor: 'var(--border-subtle)',
                  color: 'var(--text-primary)',
                }}
              >
                {speech.arabicVoices.map((v) => (
                  <option key={v.name} value={v.name}>
                    {v.label}
                  </option>
                ))}
              </select>
            </div>
          )}
        </div>
      )}

      {/* Progress bar */}
      <div className="flex items-center gap-2">
        <div
          className="flex-1 h-1.5 rounded-full overflow-hidden"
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
        <span className="text-[10px] font-extrabold shrink-0" style={{ color: 'var(--text-muted)' }}>
          {progressPercent}%
        </span>
      </div>

      {/* Main Controls */}
      <div className="flex items-center justify-between gap-2 flex-wrap">
        <div className="flex items-center gap-1.5 min-w-0 flex-1">
          <button
            type="button"
            onClick={onTogglePlay}
            disabled={!speech.supported || (speech.voicesChecked && !speech.hasArabicVoice)}
            aria-label={speech.isPlaying && !speech.isPaused ? 'إيقاف مؤقت' : 'تشغيل الاستماع الصوتي'}
            className="w-9 h-9 rounded-full flex items-center justify-center text-white shrink-0 transition-transform active:scale-95 disabled:opacity-40"
            style={{ backgroundColor: 'var(--emerald)' }}
          >
            <UiIcon type={speech.isPlaying && !speech.isPaused ? 'pause' : 'play'} className="w-4 h-4" />
          </button>

          <button
            type="button"
            onClick={onRestart}
            disabled={!speech.supported || (speech.voicesChecked && !speech.hasArabicVoice)}
            aria-label="إعادة الاستماع من البداية"
            title="إعادة القراءة من البداية"
            className="w-8 h-8 rounded-full flex items-center justify-center border shrink-0 disabled:opacity-40"
            style={{
              backgroundColor: 'var(--bg-elevated)',
              borderColor: 'var(--border-subtle)',
              color: 'var(--text-primary)',
            }}
          >
            <UiIcon type="restart" className="w-3.5 h-3.5" />
          </button>

          {speech.isPlaying && (
            <button
              type="button"
              onClick={onStop}
              aria-label="إيقاف القراءة الصوتية"
              title="إيقاف"
              className="w-8 h-8 rounded-full flex items-center justify-center border shrink-0"
              style={{
                borderColor: 'var(--border-subtle)',
                color: 'var(--text-secondary)',
              }}
            >
              <UiIcon type="stop" className="w-3.5 h-3.5" />
            </button>
          )}

          <div className="min-w-0 flex-1 mr-1">
            <p className="text-xs font-bold truncate" style={{ color: 'var(--text-primary)' }}>
              {speech.isPlaying
                ? `الفقرة ${speech.currentIndex + 1} من ${totalParagraphs} — ${title}`
                : `استماع صوتي عربي — ${title}`}
            </p>
            <p className="text-[11px] truncate" style={{ color: 'var(--text-muted)' }}>
              {speech.hasArabicVoice
                ? `الراوي: ${activeProfile.name} • اضغط أي فقرة لبدء القراءة المتزامنة`
                : speech.voicesChecked
                  ? 'بانتظار توفر صوت عربي على الجهاز'
                  : 'جاري فحص أصوات النطق العربية...'}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={() => setShowVoicesPanel((prev) => !prev)}
            className="px-2.5 py-1 rounded-lg text-xs font-bold border flex items-center gap-1"
            style={{
              backgroundColor: showVoicesPanel ? 'var(--bg-accent-soft)' : 'var(--bg-elevated)',
              borderColor: showVoicesPanel ? 'var(--emerald)' : 'var(--border-subtle)',
              color: showVoicesPanel ? 'var(--emerald)' : 'var(--text-primary)',
            }}
            title="اختيار الراوي والصوت العربي"
          >
            <UiIcon type="voice" className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">الراوي</span>
          </button>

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
