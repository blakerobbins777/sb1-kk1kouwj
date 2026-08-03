import { useState, useCallback, useRef } from 'react';
import type { PromptMode, UseCaseId } from '../utils/constants';
import type { PlatformCategory } from '../utils/platformOptimizations';
import { supabase } from '../utils/supabase';
import { isDevTestMode } from '../utils/devTestMode';

const SUPABASE_URL = import.meta.env.VITE_SUPABASE_URL as string;
const SUPABASE_ANON_KEY = import.meta.env.VITE_SUPABASE_ANON_KEY as string;

export interface EngineerOptions {
  mode: PromptMode;
  platformId: string;
  platformLabel: string;
  platformHint: string;
  platformCategory: PlatformCategory;
  tone: string;
  useCase: UseCaseId;
  detailLevel: number;
  inclExamples: boolean;
  inclConstraints: boolean;
  codeLang?: string;
  templateId?: string;
}

export interface ViolationContextEntry {
  excerpt: string;
}

export interface ValidationViolationDiagnostic {
  category: string;
  severity: string;
  evidence?: string;
  description: string;
  context?: ViolationContextEntry[];
}

export interface PromptEngineeringDiagnostics {
  detailLevel: number;
  platformId: string;

  gen1Passed: boolean;
  gen1ViolationCategories: string[];
  gen1Violations: ValidationViolationDiagnostic[];
  gen1TotalCount: number;
  gen1DistinctCount: number;
  gen1DuplicateCount: number;

  correctionAttempted: boolean;
  correctionCallOk: boolean;
  correctionErrorClass?: 'http_non_2xx' | 'max_tokens_truncation' | 'unknown';
  correctionHttpStatus?: number;
  correctionStopReason?: string;
  correctionErrorMessage?: string;
  correctionRequestStage?: 'constructed' | 'response_received' | 'wrapped_failure';
  correctionInputCharCount?: number;
  correctionDurationMs?: number;

  gen2Passed: boolean;
  gen2ViolationCategories: string[];
  gen2Violations: ValidationViolationDiagnostic[];
  gen2TotalCount: number;
  gen2DistinctCount: number;
  gen2DuplicateCount: number;

  failClosed: boolean;
  returnedGeneration: 'gen1' | 'gen2' | 'none';
}

export function usePromptEngineering() {
  const [output, setOutput] = useState('');
  const [isStreaming, setIsStreaming] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [diagnostics, setDiagnostics] = useState<PromptEngineeringDiagnostics | null>(null);
  const abortRef = useRef<AbortController | null>(null);

  const engineer = useCallback(async (rawInput: string, opts: EngineerOptions) => {
    if (!rawInput.trim()) {
      setError('Please enter a prompt first.');
      return;
    }
    setError(null);
    setOutput('');
    setDiagnostics(null);
    setIsStreaming(true);

    abortRef.current?.abort();
    abortRef.current = new AbortController();

    const timeoutId = setTimeout(() => {
      abortRef.current?.abort(new DOMException('Request timed out', 'TimeoutError'));
    }, 180_000);

    try {
      const { data: { session } } = await supabase.auth.getSession();
      const token = session?.access_token ?? SUPABASE_ANON_KEY;

      const response = await fetch(`${SUPABASE_URL}/functions/v1/evolve-prompt`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
          Apikey: SUPABASE_ANON_KEY,
        },
        body: JSON.stringify({ rawInput, devTestMode: isDevTestMode, ...opts }),
        signal: abortRef.current.signal,
      });

      clearTimeout(timeoutId);

      if (!response.ok) {
        const errBody = await response.json().catch(() => ({}));
        if (isDevTestMode && errBody.diagnostics) {
          setDiagnostics(errBody.diagnostics as PromptEngineeringDiagnostics);
        }
        throw new Error(errBody.error ?? `Server error: ${response.status}`);
      }

      const reader = response.body?.getReader();
      if (!reader) throw new Error('No response body');

      const decoder = new TextDecoder();
      let buffer = '';

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });

        const lines = buffer.split('\n');
        buffer = lines.pop() ?? '';

        for (const line of lines) {
          if (!line.startsWith('data: ')) continue;
          const payload = line.slice(6).trim();
          if (payload === '[DONE]') break;
          try {
            const parsed = JSON.parse(payload);
            const delta = parsed.delta ?? '';
            if (delta) setOutput((prev) => prev + delta);
          } catch {
            // skip
          }
        }
      }
    } catch (err: unknown) {
      clearTimeout(timeoutId);
      const name = (err as Error).name;
      if (name === 'TimeoutError') {
        setError('Request timed out. Please try again.');
      } else if (name !== 'AbortError') {
        setError((err as Error).message ?? 'An error occurred');
      }
    } finally {
      clearTimeout(timeoutId);
      setIsStreaming(false);
    }
  }, []);

  const stop = useCallback(() => {
    abortRef.current?.abort();
    setIsStreaming(false);
  }, []);

  const clear = useCallback(() => {
    setOutput('');
    setError(null);
    setDiagnostics(null);
  }, []);

  const setOutputDirectly = useCallback((text: string) => {
    setOutput(text);
    setError(null);
    setDiagnostics(null);
  }, []);

  return { output, isStreaming, error, diagnostics, engineer, stop, clear, setOutputDirectly };
}
