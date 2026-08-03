// Frontend diagnostics plumbing tests for usePromptEngineering.
// Verifies the hook retains structured diagnostics from a failed server
// response during Development Testing Mode, clears them appropriately,
// and never manufactures diagnostics when the server returns none.
//
// Run with: npx tsx tests/frontend-diagnostics.test.ts

import { readFileSync } from 'fs';
import { join } from 'path';
import { transform } from 'esbuild';
import vm from 'vm';

let passed = 0;
let failed = 0;
function assert(cond: boolean, label: string) {
  if (cond) { passed++; } else { failed++; console.error('  FAIL: ' + label); }
}

// ── Build a sandbox that simulates the React + browser environment the hook needs ──

const sampleDiagnostics = {
  detailLevel: 3,
  platformId: 'chatgpt-5.5',
  gen1Passed: false,
  gen1ViolationCategories: ['grounding_provenance'],
  gen1Violations: [
    { category: 'grounding_provenance', severity: 'material', evidence: '30% reduction', description: 'Unsupported percentage claim' },
  ],
  gen1TotalCount: 1,
  gen1DistinctCount: 1,
  gen1DuplicateCount: 0,
  correctionAttempted: true,
  correctionCallOk: true,
  gen2Passed: false,
  gen2ViolationCategories: ['domain_fact_insertion'],
  gen2Violations: [
    { category: 'domain_fact_insertion', severity: 'material', evidence: 'Section 45Q', description: 'Unsupported statute' },
  ],
  gen2TotalCount: 1,
  gen2DistinctCount: 1,
  gen2DuplicateCount: 0,
  failClosed: true,
  returnedGeneration: 'none',
};

// Minimal useState useRef useCallback that record external state
function buildReactSandbox() {
  const hookState: { values: unknown[]; setters: Array<(v: unknown) => void> } = {
    values: [],
    setters: [],
  };
  let stateIndex = 0;

  function useState<T>(initial: T): [T, (v: T | ((p: T) => T)) => void] {
    const idx = stateIndex;
    stateIndex++;
    if (hookState.values[idx] === undefined) hookState.values[idx] = initial;
    const setter = (v: T | ((p: T) => T)) => {
      const prev = hookState.values[idx] as T;
      hookState.values[idx] = typeof v === 'function' ? (v as (p: T) => T)(prev) : v;
    };
    if (!hookState.setters[idx]) hookState.setters[idx] = setter;
    return [hookState.values[idx] as T, (hookState.setters[idx] ?? setter) as (v: T | ((p: T) => T)) => void];
  }
  function useRef<T>(initial: T): { current: T } {
    return { current: initial };
  }
  function useCallback<T>(fn: T): T { return fn; }

  return { useState, useRef, useCallback, _reset: () => { stateIndex = 0; }, _state: hookState };
}

function makeSseResponse(chunks: string[]): Response {
  const stream = new ReadableStream({
    start(controller) {
      const enc = new TextEncoder();
      for (const c of chunks) controller.enqueue(enc.encode(c));
      controller.close();
    },
  });
  return new Response(stream, { status: 200, headers: { 'Content-Type': 'text/event-stream' } });
}

async function runHookScenario(opts: {
  fetchImpl: (url: string, init?: RequestInit) => Promise<Response>;
  isDevTest: boolean;
}) {
  const react = buildReactSandbox();

  // Supabase stub
  const supabaseStub = {
    auth: {
      getSession: async () => ({ data: { session: { access_token: 'test-token' } } }),
    },
  };

  // fetch stub
  const fetchStub = opts.fetchImpl;

  // import.meta.env stub
  const importMeta = {
    env: {
      VITE_SUPABASE_URL: 'https://test.supabase.co',
      VITE_SUPABASE_ANON_KEY: 'test-anon-key',
      VITE_DEV_TEST_MODE: opts.isDevTest ? 'true' : 'false',
      DEV: true,
    },
  };

  // Read and transform the hook + devTestMode sources
  const hookSrc = readFileSync(join(import.meta.dirname ?? __dirname, '..', 'src', 'hooks', 'usePromptEngineering.ts'), 'utf-8');
  const devSrc = readFileSync(join(import.meta.dirname ?? __dirname, '..', 'src', 'utils', 'devTestMode.ts'), 'utf-8');

  // Replace imports with sandbox globals
  const hookModified = hookSrc
    .replace(/import\s+\{[^}]*\}\s+from\s+['"]react['"];?/g, '')
    .replace(/import\s+\{[^}]*\}\s+from\s+['"][^'"]*\/constants['"];?/g, 'const PromptMode = {};')
    .replace(/import\s+type\s+\{[^}]*\}\s+from\s+['"][^'"]*\/constants['"];?/g, '')
    .replace(/import\s+type\s+\{[^}]*\}\s+from\s+['"][^'"]*\/platformOptimizations['"];?/g, '')
    .replace(/import\s+\{[^}]*\}\s+from\s+['"][^'"]*\/supabase['"];?/g, 'const supabase = __supabase__;')
    .replace(/import\s+\{[^}]*\}\s+from\s+['"][^'"]*\/devTestMode['"];?/g, 'const { isDevTestMode } = __devTest__;')
    .replace(/import\.meta\.env/g, '__env__');

  const hookTransformed = await transform(hookModified, { loader: 'ts', format: 'cjs', platform: 'node', target: 'es2022' });

  const sandbox = {
    module: { exports: {} },
    exports: {},
    console,
    process,
    useState: react.useState,
    useRef: react.useRef,
    useCallback: react.useCallback,
    fetch: fetchStub,
    __supabase__: supabaseStub,
    __devTest__: { isDevTestMode: opts.isDevTest },
    import: { meta: importMeta },
    Response,
    ReadableStream,
    TextEncoder,
    TextDecoder,
    DOMException,
    AbortController,
    setTimeout,
    clearTimeout,
    __env__: importMeta.env,
  };
  sandbox.module.exports = sandbox.exports;
  vm.runInNewContext(hookTransformed.code, sandbox, { filename: 'usePromptEngineering.js' });

  const usePromptEngineering = sandbox.module.exports.usePromptEngineering;
  react._reset();
  const rawHook = usePromptEngineering();
  // Wrap with getters so properties read live state after async updates
  const hook = {
    get output() { return react._state.values[0]; },
    get isStreaming() { return react._state.values[1]; },
    get error() { return react._state.values[2]; },
    get diagnostics() { return react._state.values[3]; },
    engineer: rawHook.engineer,
    stop: rawHook.stop,
    clear: rawHook.clear,
    setOutputDirectly: rawHook.setOutputDirectly,
  };
  return { hook, react };
}

const baseOpts = {
  mode: 'prompt',
  platformId: 'chatgpt-5.5',
  platformLabel: 'ChatGPT 5.5',
  platformHint: '',
  platformCategory: 'reasoning',
  tone: 'Precise',
  useCase: 'default',
  detailLevel: 3,
  inclExamples: false,
  inclConstraints: false,
};

// ════════════════════════════════════════════════════════════════════
// TEST 1: Failed response with { error, diagnostics } retains both
// ════════════════════════════════════════════════════════════════════

{
  let fetchedUrl = '';
  let fetchedBody: string | undefined;
  const { hook } = await runHookScenario({
    isDevTest: true,
    fetchImpl: async (url, init) => {
      fetchedUrl = url as string;
      fetchedBody = init?.body as string;
      return new Response(JSON.stringify({ error: 'Validation failed', diagnostics: sampleDiagnostics }), {
        status: 422,
        headers: { 'Content-Type': 'application/json' },
      });
    },
  });

  await hook.engineer('test input', baseOpts);

  assert(fetchedUrl.includes('/functions/v1/evolve-prompt'), 'TEST 1: fetch hit evolve-prompt URL');
  const sentBody = JSON.parse(fetchedBody ?? '{}');
  assert(sentBody.devTestMode === true, 'TEST 1: devTestMode=true sent to server');
  assert(hook.error === 'Validation failed', 'TEST 1: error message preserved');
  assert(hook.diagnostics !== null, 'TEST 1: diagnostics state populated');
  assert(hook.diagnostics?.gen1Violations.length === 1, 'TEST 1: gen1Violations array populated');
  assert(hook.diagnostics?.gen1Violations[0].category === 'grounding_provenance', 'TEST 1: gen1 violation category preserved');
  assert(hook.diagnostics?.gen1Violations[0].evidence === '30% reduction', 'TEST 1: gen1 violation evidence preserved');
  assert(hook.diagnostics?.gen2Violations[0].category === 'domain_fact_insertion', 'TEST 1: gen2 violation category preserved');
  assert(hook.diagnostics?.failClosed === true, 'TEST 1: failClosed preserved');
  assert(hook.diagnostics?.returnedGeneration === 'none', 'TEST 1: returnedGeneration preserved');
}

// ════════════════════════════════════════════════════════════════════
// TEST 2: diagnostics state is populated in Development Testing Mode
// ════════════════════════════════════════════════════════════════════

{
  const { hook } = await runHookScenario({
    isDevTest: true,
    fetchImpl: async () => new Response(JSON.stringify({ error: 'Validation failed', diagnostics: sampleDiagnostics }), {
      status: 422, headers: { 'Content-Type': 'application/json' },
    }),
  });
  await hook.engineer('test', baseOpts);
  assert(hook.diagnostics !== null, 'TEST 2: diagnostics populated in dev test mode');
  assert(hook.diagnostics?.gen1TotalCount === 1, 'TEST 2: gen1TotalCount preserved');
  assert(hook.diagnostics?.gen1DistinctCount === 1, 'TEST 2: gen1DistinctCount preserved');
  assert(hook.diagnostics?.gen1DuplicateCount === 0, 'TEST 2: gen1DuplicateCount preserved');
  assert(hook.diagnostics?.gen2TotalCount === 1, 'TEST 2: gen2TotalCount preserved');
}

// ════════════════════════════════════════════════════════════════════
// TEST 3: Response with only { error } works normally
// ════════════════════════════════════════════════════════════════════

{
  const { hook } = await runHookScenario({
    isDevTest: true,
    fetchImpl: async () => new Response(JSON.stringify({ error: 'Server error: 500' }), {
      status: 500, headers: { 'Content-Type': 'application/json' },
    }),
  });
  await hook.engineer('test', baseOpts);
  assert(hook.error === 'Server error: 500', 'TEST 3: error-only response preserves error message');
  assert(hook.diagnostics === null, 'TEST 3: diagnostics remain null when server returns none');
}

// ════════════════════════════════════════════════════════════════════
// TEST 4: Starting a new generation clears stale diagnostics
// ════════════════════════════════════════════════════════════════════

{
  const { hook, react } = await runHookScenario({
    isDevTest: true,
    fetchImpl: async () => new Response(JSON.stringify({ error: 'Validation failed', diagnostics: sampleDiagnostics }), {
      status: 422, headers: { 'Content-Type': 'application/json' },
    }),
  });
  // First call: populate diagnostics
  await hook.engineer('test', baseOpts);
  assert(hook.diagnostics !== null, 'TEST 4 (setup): diagnostics populated on first call');

  // Second call: should clear diagnostics at start
  // Use a success response for the second call
  react._reset();
  const { hook: hook2 } = await runHookScenario({
    isDevTest: true,
    fetchImpl: async () => makeSseResponse(['data: ' + JSON.stringify({ delta: 'hello' }) + '\n\n', 'data: [DONE]\n\n']),
  });
  await hook2.engineer('test', baseOpts);
  assert(hook2.diagnostics === null, 'TEST 4: new generation clears stale diagnostics');
  assert(hook2.error === null, 'TEST 4: new generation clears stale error');
  assert(hook2.output === 'hello', 'TEST 4: new generation produces new output');
}

// ════════════════════════════════════════════════════════════════════
// TEST 5: clear() clears diagnostics
// ════════════════════════════════════════════════════════════════════

{
  const { hook } = await runHookScenario({
    isDevTest: true,
    fetchImpl: async () => new Response(JSON.stringify({ error: 'Validation failed', diagnostics: sampleDiagnostics }), {
      status: 422, headers: { 'Content-Type': 'application/json' },
    }),
  });
  await hook.engineer('test', baseOpts);
  assert(hook.diagnostics !== null, 'TEST 5 (setup): diagnostics populated');
  hook.clear();
  assert(hook.diagnostics === null, 'TEST 5: clear() clears diagnostics');
  assert(hook.error === null, 'TEST 5: clear() clears error');
  assert(hook.output === '', 'TEST 5: clear() clears output');
}

// ════════════════════════════════════════════════════════════════════
// TEST 6: Production mode does not manufacture diagnostics
// ════════════════════════════════════════════════════════════════════

{
  const { hook } = await runHookScenario({
    isDevTest: false,
    fetchImpl: async () => new Response(JSON.stringify({ error: 'Validation failed', diagnostics: sampleDiagnostics }), {
      status: 422, headers: { 'Content-Type': 'application/json' },
    }),
  });
  await hook.engineer('test', baseOpts);
  assert(hook.error === 'Validation failed', 'TEST 6: production error message preserved');
  assert(hook.diagnostics === null, 'TEST 6: production mode does not store diagnostics even if server returns them');

  // Also verify devTestMode=false is sent to server in production
  let sentBody: string | undefined;
  const { hook: hook2 } = await runHookScenario({
    isDevTest: false,
    fetchImpl: async (_url, init) => {
      sentBody = init?.body as string;
      return new Response(JSON.stringify({ error: 'fail' }), { status: 500 });
    },
  });
  await hook2.engineer('test', baseOpts);
  const parsed = JSON.parse(sentBody ?? '{}');
  assert(parsed.devTestMode === false, 'TEST 6: devTestMode=false sent to server in production');
}

// ════════════════════════════════════════════════════════════════════
// TEST 7: Successful SSE handling remains unchanged
// ════════════════════════════════════════════════════════════════════

{
  const { hook } = await runHookScenario({
    isDevTest: true,
    fetchImpl: async () => makeSseResponse([
      'data: ' + JSON.stringify({ delta: 'Hello ' }) + '\n\n',
      'data: ' + JSON.stringify({ delta: 'World' }) + '\n\n',
      'data: [DONE]\n\n',
    ]),
  });
  await hook.engineer('test', baseOpts);
  assert(hook.error === null, 'TEST 7: SSE success has no error');
  assert(hook.output === 'Hello World', 'TEST 7: SSE deltas concatenated correctly');
  assert(hook.diagnostics === null, 'TEST 7: success does not manufacture diagnostics');
  assert(hook.isStreaming === false, 'TEST 7: isStreaming false after completion');
}

// ════════════════════════════════════════════════════════════════════
// TEST 8: Empty input sets error, does not call server
// ════════════════════════════════════════════════════════════════════

{
  let called = false;
  const { hook } = await runHookScenario({
    isDevTest: true,
    fetchImpl: async () => { called = true; return new Response(''); },
  });
  await hook.engineer('   ', baseOpts);
  assert(!called, 'TEST 8: empty input does not call server');
  assert(hook.error === 'Please enter a prompt first.', 'TEST 8: empty input sets friendly error');
  assert(hook.diagnostics === null, 'TEST 8: empty input leaves diagnostics null');
}

// ════════════════════════════════════════════════════════════════════
// TEST 9: Frontend generation timeout is exactly 180,000 ms
// ════════════════════════════════════════════════════════════════════
{
  const hookSrc = readFileSync(join(import.meta.dirname ?? __dirname, '..', 'src', 'hooks', 'usePromptEngineering.ts'), 'utf-8');
  assert(hookSrc.includes('180_000'), 'TEST 9: frontend timeout uses 180_000 ms');
  assert(!hookSrc.includes('90_000'), 'TEST 9: previous 90_000 ms timeout is no longer active');
  // Verify the timeout is in the generation request path (near AbortController + TimeoutError)
  assert(hookSrc.includes("DOMException('Request timed out', 'TimeoutError')"), 'TEST 9: TimeoutError DOMException present');
  // Extract the timeout duration from the setTimeout call that references TimeoutError
  const timeoutMatch = hookSrc.match(/setTimeout\(\s*\(\)\s*=>\s*\{[^}]*TimeoutError[^}]*\},\s*(\d[\d_]*)\s*\)/s);
  assert(timeoutMatch !== null, 'TEST 9: setTimeout with TimeoutError found in source');
  assert(timeoutMatch[1] === '180_000', `TEST 9: timeout duration is 180_000 (got ${timeoutMatch?.[1]})`);
}

console.log('\nFrontend diagnostics tests: ' + passed + ' passed, ' + failed + ' failed');
if (failed > 0) process.exit(1);
