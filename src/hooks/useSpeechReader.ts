import { useCallback, useEffect, useRef, useState } from 'react';

export interface SpeechState {
  supported: boolean;
  isPlaying: boolean;
  isPaused: boolean;
  currentIndex: number;
  rate: number;
  sleepMinutes: number | null;
  sleepRemainingSec: number | null;
  hasArabicVoice: boolean;
}

export function useSpeechReader(
  paragraphs: string[],
  initialRate: number,
  onParagraphChange?: (index: number) => void
) {
  const supported = typeof window !== 'undefined' && 'speechSynthesis' in window;
  const [isPlaying, setIsPlaying] = useState(false);
  const [isPaused, setIsPaused] = useState(false);
  const [currentIndex, setCurrentIndex] = useState<number>(-1);
  const [rate, setRate] = useState<number>(initialRate);
  const [sleepMinutes, setSleepMinutes] = useState<number | null>(null);
  const [sleepRemainingSec, setSleepRemainingSec] = useState<number | null>(null);
  const [hasArabicVoice, setHasArabicVoice] = useState<boolean>(true);

  const paragraphsRef = useRef(paragraphs);
  const rateRef = useRef(rate);
  const activeRunIdRef = useRef(0);
  const voiceRef = useRef<SpeechSynthesisVoice | null>(null);

  paragraphsRef.current = paragraphs;
  rateRef.current = rate;

  const pickArabicVoice = useCallback(() => {
    if (!supported) return;
    const voices = window.speechSynthesis.getVoices();
    const arVoice =
      voices.find((v) => v.lang.toLowerCase().startsWith('ar-sa')) ||
      voices.find((v) => v.lang.toLowerCase().startsWith('ar-eg')) ||
      voices.find((v) => v.lang.toLowerCase().startsWith('ar')) ||
      null;
    voiceRef.current = arVoice;
    if (voices.length > 0) {
      setHasArabicVoice(Boolean(arVoice));
    }
  }, [supported]);

  useEffect(() => {
    if (!supported) return;
    pickArabicVoice();
    window.speechSynthesis.onvoiceschanged = pickArabicVoice;
    return () => {
      window.speechSynthesis.onvoiceschanged = null;
    };
  }, [supported, pickArabicVoice]);

  const stop = useCallback(() => {
    activeRunIdRef.current += 1;
    if (supported) {
      window.speechSynthesis.cancel();
    }
    setIsPlaying(false);
    setIsPaused(false);
    setCurrentIndex(-1);
  }, [supported]);

  // Stop when paragraphs (entry) changes
  useEffect(() => {
    stop();
  }, [paragraphs, stop]);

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
    (startIndex: number) => {
      if (!supported) return;
      const list = paragraphsRef.current;
      if (startIndex < 0 || startIndex >= list.length) {
        stop();
        return;
      }

      const runId = ++activeRunIdRef.current;
      window.speechSynthesis.cancel();

      const speakItem = (idx: number) => {
        if (runId !== activeRunIdRef.current) return;
        if (idx >= paragraphsRef.current.length) {
          setIsPlaying(false);
          setIsPaused(false);
          setCurrentIndex(-1);
          return;
        }

        const utterance = new SpeechSynthesisUtterance(paragraphsRef.current[idx]);
        utterance.lang = voiceRef.current?.lang || 'ar-SA';
        if (voiceRef.current) utterance.voice = voiceRef.current;
        utterance.rate = rateRef.current;
        utterance.pitch = 1;

        utterance.onstart = () => {
          if (runId !== activeRunIdRef.current) return;
          setCurrentIndex(idx);
          setIsPlaying(true);
          setIsPaused(false);
          onParagraphChange?.(idx);
        };

        utterance.onend = () => {
          if (runId !== activeRunIdRef.current) return;
          speakItem(idx + 1);
        };

        utterance.onerror = () => {
          if (runId !== activeRunIdRef.current) return;
          setIsPlaying(false);
          setIsPaused(false);
        };

        window.speechSynthesis.speak(utterance);
      };

      setCurrentIndex(startIndex);
      setIsPlaying(true);
      setIsPaused(false);
      onParagraphChange?.(startIndex);
      speakItem(startIndex);
    },
    [supported, stop, onParagraphChange]
  );

  const togglePlayPause = useCallback(() => {
    if (!supported) return;
    if (!isPlaying) {
      speakFrom(currentIndex >= 0 ? currentIndex : 0);
      return;
    }
    if (isPaused) {
      window.speechSynthesis.resume();
      setIsPaused(false);
    } else {
      window.speechSynthesis.pause();
      setIsPaused(true);
    }
  }, [supported, isPlaying, isPaused, currentIndex, speakFrom]);

  const changeRate = useCallback(
    (newRate: number) => {
      setRate(newRate);
      rateRef.current = newRate;
      if (isPlaying && !isPaused && currentIndex >= 0) {
        speakFrom(currentIndex);
      }
    },
    [isPlaying, isPaused, currentIndex, speakFrom]
  );

  const setSleepTimer = useCallback((mins: number | null) => {
    setSleepMinutes(mins);
    setSleepRemainingSec(mins ? mins * 60 : null);
  }, []);

  return {
    state: {
      supported,
      isPlaying,
      isPaused,
      currentIndex,
      rate,
      sleepMinutes,
      sleepRemainingSec,
      hasArabicVoice,
    } as SpeechState,
    speakFrom,
    togglePlayPause,
    stop,
    changeRate,
    setSleepTimer,
  };
}
