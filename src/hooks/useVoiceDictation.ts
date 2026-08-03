import { useState, useRef, useCallback, useEffect } from 'react';

interface SpeechRecognitionEvent extends Event {
  resultIndex: number;
  results: SpeechRecognitionResultList;
}

interface SpeechRecognitionErrorEvent extends Event {
  error: string;
  message: string;
}

interface SpeechRecognitionResultList {
  length: number;
  item(index: number): SpeechRecognitionResult;
  [index: number]: SpeechRecognitionResult;
}

interface SpeechRecognitionResult {
  isFinal: boolean;
  length: number;
  item(index: number): SpeechRecognitionAlternative;
  [index: number]: SpeechRecognitionAlternative;
}

interface SpeechRecognitionAlternative {
  transcript: string;
  confidence: number;
}

interface ISpeechRecognition extends EventTarget {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  maxAlternatives: number;
  start(): void;
  stop(): void;
  abort(): void;
  onresult: ((event: SpeechRecognitionEvent) => void) | null;
  onerror: ((event: SpeechRecognitionErrorEvent) => void) | null;
  onend: (() => void) | null;
  onstart: (() => void) | null;
}

interface SpeechRecognitionConstructor {
  new (): ISpeechRecognition;
}

function getSpeechRecognitionCtor(): SpeechRecognitionConstructor | null {
  if (typeof window === 'undefined') return null;
  const w = window as Window & {
    SpeechRecognition?: SpeechRecognitionConstructor;
    webkitSpeechRecognition?: SpeechRecognitionConstructor;
  };
  return w.SpeechRecognition ?? w.webkitSpeechRecognition ?? null;
}

export type DictationStatus = 'idle' | 'listening' | 'error';

export interface UseVoiceDictationReturn {
  isSupported: boolean;
  status: DictationStatus;
  interimText: string;
  start: (onText: (text: string) => void) => void;
  stop: () => void;
  errorMessage: string | null;
}

export function useVoiceDictation(): UseVoiceDictationReturn {
  const isSupported = getSpeechRecognitionCtor() !== null;
  const [status, setStatus] = useState<DictationStatus>('idle');
  const [interimText, setInterimText] = useState('');
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const recognitionRef = useRef<ISpeechRecognition | null>(null);
  // Always up-to-date callback — updated by the caller every render via start().
  const onTextRef = useRef<((text: string) => void) | null>(null);
  // Mirrors the React status state so closures inside recognition event handlers
  // never read stale values from a captured render.
  const statusRef = useRef<DictationStatus>('idle');
  const shouldRestartRef = useRef(false);

  const setStatusSynced = (s: DictationStatus) => {
    statusRef.current = s;
    setStatus(s);
  };

  const stop = useCallback(() => {
    shouldRestartRef.current = false;
    recognitionRef.current?.stop();
    setStatusSynced('idle');
    setInterimText('');
  }, []);

  const start = useCallback((onText: (text: string) => void) => {
    const Ctor = getSpeechRecognitionCtor();
    if (!Ctor) return;

    // Always keep the callback ref pointing at the latest closure from the caller.
    // This is the key fix for stale-closure data loss: the caller must update
    // onTextRef on every render so that each final-segment callback sees the
    // current `value` and `selectionStart` at invocation time, not at start() time.
    onTextRef.current = onText;

    // If already listening (e.g. called to refresh the callback), don't restart the
    // hardware session — just update the ref and return.
    if (statusRef.current === 'listening') return;

    if (recognitionRef.current) {
      try { recognitionRef.current.abort(); } catch { /* noop */ }
    }

    shouldRestartRef.current = true;
    setErrorMessage(null);
    setInterimText('');
    setStatusSynced('listening');

    const rec = new Ctor();
    rec.lang = '';
    rec.continuous = true;
    rec.interimResults = true;
    rec.maxAlternatives = 1;

    rec.onresult = (event: SpeechRecognitionEvent) => {
      let interim = '';
      for (let i = event.resultIndex; i < event.results.length; i++) {
        const result = event.results[i];
        const transcript = result.item(0).transcript;
        if (result.isFinal) {
          // onTextRef.current is always the latest callback — never stale.
          onTextRef.current?.(transcript);
        } else {
          interim += transcript;
        }
      }
      setInterimText(interim);
    };

    rec.onerror = (event: SpeechRecognitionErrorEvent) => {
      if (event.error === 'no-speech' || event.error === 'aborted') return;
      if (event.error === 'not-allowed' || event.error === 'service-not-allowed') {
        shouldRestartRef.current = false;
        setStatusSynced('error');
        setErrorMessage('Microphone access denied. Check browser permissions to use voice dictation.');
        return;
      }
      if (event.error === 'audio-capture') {
        shouldRestartRef.current = false;
        setStatusSynced('error');
        setErrorMessage('No microphone detected. Connect a microphone to use voice dictation.');
        return;
      }
      shouldRestartRef.current = false;
      setStatusSynced('error');
      setErrorMessage('Voice dictation error. Please try again.');
    };

    rec.onend = () => {
      setInterimText('');
      // Read statusRef (not closed-over status) so this never uses a stale render value.
      if (shouldRestartRef.current && statusRef.current === 'listening') {
        // Continuation of the same user dictation session — restart immediately.
        // onTextRef is still current; no session state resets here.
        try { rec.start(); } catch { /* already started */ }
      } else {
        setStatusSynced('idle');
      }
    };

    recognitionRef.current = rec;

    try {
      rec.start();
    } catch {
      setStatusSynced('error');
      setErrorMessage('Could not start voice dictation. Please try again.');
    }
  }, []); // No dependencies — all mutable state is accessed through refs.

  useEffect(() => {
    return () => {
      shouldRestartRef.current = false;
      const rec = recognitionRef.current;
      if (rec) {
        try { rec.abort(); } catch { /* noop */ }
        recognitionRef.current = null;
      }
    };
  }, []);

  return { isSupported, status, interimText, start, stop, errorMessage };
}
