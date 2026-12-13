import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ARABIC_NARRATOR_PROFILES,
  ArabicNarratorProfile,
  ArabicVoiceOption,
  AndroidTtsEventPayload,
  chunkArabicText,
  getAndroidArabicVoicesSnapshot,
  getStrictArabicWebVoices,
  isAndroidTtsBridgePresent,
  isStrictArabicLang,
  pickBestArabicVoice,
} from '../utils/arabicNarration';

export interface SpeechState {
  supported: boolean;
  engine: 'android' | 'web' | 'none';
  isPlaying: boolean;
  isPaused: boolean;
  currentIndex: number;
  chunkIndex: number;
  totalChunks: number;
  rate: number;
  sleepMinutes: number | null;
  sleepRemainingSec: number | null;
  hasArabicVoice: boolean;
  voicesChecked: boolean;
  arabicVoices: ArabicVoiceOption[];
  selectedVoiceName: string;
  selectedProfileId: string;
  profiles: ArabicNarratorProfile[];
  errorMessage: string | null;
}

interface UseSpeechReaderOptions {
  paragraphs: string[];
  initialRate: number;
  initialProfileId?: string;
  initialVoiceName?: string;
  scopeKey?: string;
  onParagraphChange?: (index: number) => void;
  onCompleteAll?: () => void;
}

export function useSpeechReader({
  paragraphs,
  initialRate,
  initialProfileId,
  initialVoiceName,
  scopeKey,
  onParagraphChange,
  onCompleteAll,
}: UseSpeechReaderOptions) {
  const hasAndroid = isAndroidTtsBridgePresent();
  const hasWebSpeech =
    typeof window !== 'undefined' &&
    'speechSynthesis' in window &&
    typeof SpeechSynthesisUtterance !== 'undefined';

  const engine: 'android' | 'web' | 'none' = hasAndroid
    ? 'android'
    : hasWebSpeech
      ? 'web'
      : 'none';
  const supported = engine !== 'none';

  const [isPlaying, setIsPlaying] = useState(false);
  const [isPaused, setIsPaused] = useState(false);
  const [currentIndex, setCurrentIndex] = useState<number>(-1);
  const [chunkIndex, setChunkIndex] = useState<number>(0);
  const [totalChunks, setTotalChunks] = useState<number>(0);
  const [rate, setRate] = useState<number>(initialRate);
  const [sleepMinutes, setSleepMinutes] = useState<number | null>(null);
  const [sleepRemainingSec, setSleepRemainingSec] = useState<number | null>(null);
  const [arabicVoices, setArabicVoices] = useState<ArabicVoiceOption[]>([]);
  const [voicesChecked, setVoicesChecked] = useState<boolean>(!supported);
  const [selectedProfileId, setSelectedProfileId] = useState<string>(
    initialProfileId && ARABIC_NARRATOR_PROFILES.some((p) => p.id === initialProfileId)
      ? initialProfileId
      : ARABIC_NARRATOR_PROFILES[0].id
  );
  const [selectedVoiceName, setSelectedVoiceName] = useState<string>(initialVoiceName || '');
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const paragraphsRef = useRef(paragraphs);
  const rateRef = useRef(rate);
  const arabicVoicesRef = useRef(arabicVoices);
  const selectedProfileRef = useRef<ArabicNarratorProfile>(ARABIC_NARRATOR_PROFILES[0]);
  const selectedVoiceNameRef = useRef(selectedVoiceName);
  const activeRunIdRef = useRef(0);
  const currentIndexRef = useRef(-1);
  const currentChunkRef = useRef(0);
  const currentChunksRef = useRef<string[]>([]);
  const pendingUtteranceIdRef = useRef<string | null>(null);
  const androidAdvanceRef = useRef<((utteranceId: string, ok: boolean, err?: string) => void) | null>(null);
  const onParagraphChangeRef = useRef(onParagraphChange);
  const onCompleteAllRef = useRef(onCompleteAll);

  const selectedProfile = useMemo(
    () =>
      ARABIC_NARRATOR_PROFILES.find((p) => p.id === selectedProfileId) ||
      ARABIC_NARRATOR_PROFILES[0],
    [selectedProfileId]
  );

  paragraphsRef.current = paragraphs;
  rateRef.current = rate;
  arabicVoicesRef.current = arabicVoices;
  selectedProfileRef.current = selectedProfile;
  selectedVoiceNameRef.current = selectedVoiceName;
  onParagraphChangeRef.current = onParagraphChange;
  onCompleteAllRef.current = onCompleteAll;

  const hasArabicVoice = arabicVoices.length > 0;

  const refreshVoices = useCallback(() => {
    if (!supported) {
      setArabicVoices([]);
      setVoicesChecked(true);
      return;
    }

    if (engine === 'android') {
      const snap = getAndroidArabicVoicesSnapshot();
      setArabicVoices(snap.voices);
      if (snap.ready || snap.voices.length > 0) {
        setVoicesChecked(true);
      }
      if (snap.voices.length > 0) {
        const chosen = pickBestArabicVoice(
          snap.voices,
          selectedProfileRef.current,
          selectedVoiceNameRef.current
        );
        if (chosen && chosen.name !== selectedVoiceNameRef.current) {
          setSelectedVoiceName(chosen.name);
        }
      }
      return;
    }

    const webVoices = getStrictArabicWebVoices();
    const rawAll = window.speechSynthesis.getVoices() || [];
    setArabicVoices(webVoices);
    if (rawAll.length > 0) {
      setVoicesChecked(true);
    }
    if (webVoices.length > 0) {
      const chosen = pickBestArabicVoice(
        webVoices,
        selectedProfileRef.current,
        selectedVoiceNameRef.current
      );
      if (chosen && chosen.name !== selectedVoiceNameRef.current) {
        setSelectedVoiceName(chosen.name);
      }
    }
  }, [supported, engine]);

  useEffect(() => {
    if (!supported) return;
    refreshVoices();

    if (engine === 'android') {
      // Android TextToSpeech initialization completes asynchronously shortly after Activity start
      let attempts = 0;
      const poll = window.setInterval(() => {
        attempts += 1;
        const snap = getAndroidArabicVoicesSnapshot();
        if (snap.ready || attempts >= 10) {
          refreshVoices();
          setVoicesChecked(true);
          window.clearInterval(poll);
        }
      }, 250);
      return () => window.clearInterval(poll);
    }

    const handleChanged = () => refreshVoices();
    window.speechSynthesis.addEventListener('voiceschanged', handleChanged);
    const fallbackTimer = window.setTimeout(() => {
      refreshVoices();
      setVoicesChecked(true);
    }, 900);

    return () => {
      window.speechSynthesis.removeEventListener('voiceschanged', handleChanged);
      window.clearTimeout(fallbackTimer);
    };
  }, [supported, engine, refreshVoices]);

  // Register Android TTS global callback bridge
  useEffect(() => {
    if (engine !== 'android') return;
    window.__onAndroidTtsEvent = (payload: AndroidTtsEventPayload) => {
      if (!payload || !payload.id) return;
      if (payload.event === 'done') {
        androidAdvanceRef.current?.(payload.id, true);
      } else if (payload.event === 'error') {
        androidAdvanceRef.current?.(payload.id, false, payload.error);
      }
    };
    return () => {
      if (window.__onAndroidTtsEvent) {
        delete window.__onAndroidTtsEvent;
      }
    };
  }, [engine]);

  const cancelHardwareSpeech = useCallback(() => {
    pendingUtteranceIdRef.current = null;
    if (engine === 'android' && window.AndroidArabicTTS) {
      try {
        window.AndroidArabicTTS.stop();
      } catch {
        // ignore bridge error on cleanup
      }
    } else if (engine === 'web' && hasWebSpeech) {
      window.speechSynthesis.cancel();
    }
  }, [engine, hasWebSpeech]);

  const stop = useCallback(() => {
    activeRunIdRef.current += 1;
    cancelHardwareSpeech();
    currentIndexRef.current = -1;
    currentChunkRef.current = 0;
    currentChunksRef.current = [];
    setIsPlaying(false);
    setIsPaused(false);
    setCurrentIndex(-1);
    setChunkIndex(0);
    setTotalChunks(0);
  }, [cancelHardwareSpeech]);

  // Stop only when scopeKey changes (switching entry in single mode or switching chapter/mode)
  useEffect(() => {
    stop();
  }, [scopeKey, stop]);

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      activeRunIdRef.current += 1;
      cancelHardwareSpeech();
    };
  }, [cancelHardwareSpeech]);

  // Sleep timer countdown
  useEffect(() => {
    if (sleepRemainingSec === null) return;
    if (sleepRemainingSec <= 0) {
      stop();
      setSleepMinutes(null);
      setSleepRemainingSec(null);
      return;
    }
    const timer = window.setInterval(() => {
      setSleepRemainingSec((prev) => (prev !== null ? prev - 1 : null));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [sleepRemainingSec, stop]);

  const speakFrom = useCallback(
    (startIndex: number, startChunkIndex = 0) => {
      if (!supported) {
        setErrorMessage('القراءة الصوتية غير متاحة في هذا المتصفح.');
        return;
      }

      // Refresh voices just in case system voices loaded late
      let currentVoices = arabicVoicesRef.current;
      if (currentVoices.length === 0) {
        if (engine === 'android') {
          currentVoices = getAndroidArabicVoicesSnapshot().voices;
        } else {
          currentVoices = getStrictArabicWebVoices();
        }
        if (currentVoices.length > 0) {
          setArabicVoices(currentVoices);
          arabicVoicesRef.current = currentVoices;
        }
      }

      const profile = selectedProfileRef.current;
      const chosenVoice = pickBestArabicVoice(
        currentVoices,
        profile,
        selectedVoiceNameRef.current
      );

      // Strict Arabic enforcement: NEVER fall back to voices[0] or any non-ar* voice!
      if (!chosenVoice || !isStrictArabicLang(chosenVoice.lang)) {
        cancelHardwareSpeech();
        setIsPlaying(false);
        setIsPaused(false);
        setVoicesChecked(true);
        setErrorMessage(
          'لا يتوفر صوت عربي (ar-SA / ar-EG) في محرك النطق على هذا الجهاز. تم إيقاف القراءة لمنع النطق بلغة أجنبية.'
        );
        return;
      }

      const list = paragraphsRef.current;
      if (startIndex < 0 || startIndex >= list.length) {
        stop();
        return;
      }

      setErrorMessage(null);
      const runId = ++activeRunIdRef.current;
      cancelHardwareSpeech();

      const effectiveRate = Math.min(2, Math.max(0.5, rateRef.current * profile.rateMultiplier));
      const effectivePitch = profile.pitch;

      const speakParagraphChunk = (pIdx: number, cIdx: number, existingChunks?: string[]) => {
        if (runId !== activeRunIdRef.current) return;

        if (pIdx >= paragraphsRef.current.length) {
          currentIndexRef.current = -1;
          currentChunkRef.current = 0;
          currentChunksRef.current = [];
          setIsPlaying(false);
          setIsPaused(false);
          setCurrentIndex(-1);
          setChunkIndex(0);
          setTotalChunks(0);
          onCompleteAllRef.current?.();
          return;
        }

        const chunks = existingChunks || chunkArabicText(paragraphsRef.current[pIdx], 200);
        if (chunks.length === 0 || cIdx >= chunks.length) {
          speakParagraphChunk(pIdx + 1, 0);
          return;
        }

        currentChunksRef.current = chunks;
        currentIndexRef.current = pIdx;
        currentChunkRef.current = cIdx;

        setCurrentIndex(pIdx);
        setChunkIndex(cIdx);
        setTotalChunks(chunks.length);
        setIsPlaying(true);
        setIsPaused(false);

        if (cIdx === 0) {
          onParagraphChangeRef.current?.(pIdx);
        }

        const chunkText = chunks[cIdx];

        if (engine === 'android' && window.AndroidArabicTTS) {
          const uttId = `ar_${runId}_${pIdx}_${cIdx}`;
          pendingUtteranceIdRef.current = uttId;

          androidAdvanceRef.current = (doneId: string, ok: boolean, err?: string) => {
            if (runId !== activeRunIdRef.current || doneId !== uttId) return;
            if (!ok) {
              setIsPlaying(false);
              setIsPaused(false);
              setErrorMessage(
                err === 'ARABIC_VOICE_UNAVAILABLE'
                  ? 'حزمة الصوت العربية غير مثبتة في إعدادات تحويل النص إلى كلام على الجهاز.'
                  : 'تعذر إتمام القراءة الصوتية العربية عبر محرك الجهاز.'
              );
              return;
            }
            if (cIdx + 1 < chunks.length) {
              speakParagraphChunk(pIdx, cIdx + 1, chunks);
            } else {
              speakParagraphChunk(pIdx + 1, 0);
            }
          };

          const accepted = window.AndroidArabicTTS.speak(
            uttId,
            chunkText,
            effectiveRate,
            effectivePitch,
            chosenVoice.name
          );
          if (!accepted) {
            setIsPlaying(false);
            setIsPaused(false);
            setErrorMessage(
              'تعذر تشغيل الصوت العربي: تأكد من تفعيل بيانات اللغة العربية في محرك النطق بالهاتف.'
            );
          }
          return;
        }

        // Web Speech API fallback (strictly bound to ar* SpeechSynthesisVoice)
        if (!chosenVoice.webVoice || !isStrictArabicLang(chosenVoice.webVoice.lang)) {
          cancelHardwareSpeech();
          setIsPlaying(false);
          setErrorMessage('تعذر التحقق من صوت عربي صالح في المتصفح.');
          return;
        }

        const utterance = new SpeechSynthesisUtterance(chunkText);
        utterance.voice = chosenVoice.webVoice;
        utterance.lang = chosenVoice.webVoice.lang;
        utterance.rate = effectiveRate;
        utterance.pitch = effectivePitch;

        utterance.onend = () => {
          if (runId !== activeRunIdRef.current) return;
          if (cIdx + 1 < chunks.length) {
            speakParagraphChunk(pIdx, cIdx + 1, chunks);
          } else {
            speakParagraphChunk(pIdx + 1, 0);
          }
        };

        utterance.onerror = (ev) => {
          if (runId !== activeRunIdRef.current) return;
          if (ev.error === 'interrupted' || ev.error === 'canceled') return;
          setIsPlaying(false);
          setIsPaused(false);
          setErrorMessage('توقفت القراءة الصوتية بسبب خطأ في محرك النطق.');
        };

        window.speechSynthesis.speak(utterance);
      };

      speakParagraphChunk(startIndex, startChunkIndex);
    },
    [supported, engine, cancelHardwareSpeech, stop]
  );

  const restart = useCallback(() => {
    speakFrom(0, 0);
  }, [speakFrom]);

  const togglePlayPause = useCallback(() => {
    if (!supported) return;

    if (!isPlaying) {
      const targetIdx = currentIndexRef.current >= 0 ? currentIndexRef.current : 0;
      const targetChunk = currentIndexRef.current >= 0 ? currentChunkRef.current : 0;
      speakFrom(targetIdx, targetChunk);
      return;
    }

    if (engine === 'android') {
      if (isPaused) {
        const resumeIdx = currentIndexRef.current >= 0 ? currentIndexRef.current : 0;
        const resumeChunk = currentIndexRef.current >= 0 ? currentChunkRef.current : 0;
        speakFrom(resumeIdx, resumeChunk);
      } else {
        activeRunIdRef.current += 1;
        cancelHardwareSpeech();
        setIsPaused(true);
      }
      return;
    }

    if (isPaused) {
      window.speechSynthesis.resume();
      setIsPaused(false);
    } else {
      window.speechSynthesis.pause();
      setIsPaused(true);
    }
  }, [supported, engine, isPlaying, isPaused, speakFrom, cancelHardwareSpeech]);

  const changeRate = useCallback(
    (newRate: number) => {
      setRate(newRate);
      rateRef.current = newRate;
      if (isPlaying && !isPaused && currentIndexRef.current >= 0) {
        speakFrom(currentIndexRef.current, currentChunkRef.current);
      }
    },
    [isPlaying, isPaused, speakFrom]
  );

  const selectProfile = useCallback(
    (profileId: string) => {
      const found = ARABIC_NARRATOR_PROFILES.find((p) => p.id === profileId);
      if (!found) return;
      setSelectedProfileId(profileId);
      selectedProfileRef.current = found;
      if (isPlaying && !isPaused && currentIndexRef.current >= 0) {
        speakFrom(currentIndexRef.current, currentChunkRef.current);
      }
    },
    [isPlaying, isPaused, speakFrom]
  );

  const selectVoice = useCallback(
    (voiceName: string) => {
      const found = arabicVoicesRef.current.find((v) => v.name === voiceName);
      if (!found || !isStrictArabicLang(found.lang)) return;
      setSelectedVoiceName(voiceName);
      selectedVoiceNameRef.current = voiceName;
      if (isPlaying && !isPaused && currentIndexRef.current >= 0) {
        speakFrom(currentIndexRef.current, currentChunkRef.current);
      }
    },
    [isPlaying, isPaused, speakFrom]
  );

  const setSleepTimer = useCallback((mins: number | null) => {
    setSleepMinutes(mins);
    setSleepRemainingSec(mins ? mins * 60 : null);
  }, []);

  return {
    state: {
      supported,
      engine,
      isPlaying,
      isPaused,
      currentIndex,
      chunkIndex,
      totalChunks,
      rate,
      sleepMinutes,
      sleepRemainingSec,
      hasArabicVoice,
      voicesChecked,
      arabicVoices,
      selectedVoiceName,
      selectedProfileId,
      profiles: ARABIC_NARRATOR_PROFILES,
      errorMessage,
    } as SpeechState,
    speakFrom,
    restart,
    togglePlayPause,
    stop,
    changeRate,
    selectProfile,
    selectVoice,
    setSleepTimer,
  };
}
