'use client';

import { Fragment, useEffect, useMemo, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import {
  Sparkles, Send, Play, Pause, SkipBack, SkipForward, RotateCcw,
  Volume2, VolumeX, Code2, Bug, Rocket, MessageSquare, HelpCircle, Loader2,
  Copy, Check, Trash2
} from 'lucide-react';
import { api } from '../../lib/api';
import { VisualCanvas } from '../../components/VisualCanvas';
import { Step } from '../../lib/traces';
import { saveExecutionSession } from '../../lib/execution-session';
import { normalizeTrace } from '../../lib/trace-events';
import { speakAsync, cancelNarration, setVoiceEnabled } from '../../lib/voice';

interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  code?: string;
  language?: 'python' | 'cpp' | 'java';
  algorithmName?: string;
  provider?: string;
}

interface TracePayload {
  algorithm_name: string;
  language: string;
  code_lines: string[];
  complexity?: { time: string; space: string };
  steps: Step[];
  explanation_summary: string;
  provider_used: string;
  trace_mode?: string;
  trace_badge?: string;
  operations_summary?: Record<string, number>;
  warnings?: string[];
}

const STARTER_PROMPTS = [
  'Explain Two Sum using Hash Map',
  'Can you give me in C++?',
  'How does Binary Search work on [3, 7, 12, 19, 24, 31]?',
  'Show Array Insertion with right-to-left shifting',
  'Trace Insertion Sort step by step',
];

function renderFormattedText(text: string) {
  const lines = text.split('\n');
  return lines.map((line, lIdx) => {
    const tokens = line.split(/(\*\*[^*]+\*\*|`[^`]+`)/g);
    return (
      <div key={lIdx} style={{ minHeight: line.trim() ? undefined : 8 }}>
        {tokens.map((tok, tIdx) => {
          if (tok.startsWith('**') && tok.endsWith('**')) {
            return <strong key={tIdx} style={{ color: '#eef2ff' }}>{tok.slice(2, -2)}</strong>;
          }
          if (tok.startsWith('`') && tok.endsWith('`')) {
            return (
              <code key={tIdx} style={{ background: '#111726', color: '#9da7ff', padding: '1px 5px', borderRadius: 4, fontSize: '0.9em', fontFamily: 'JetBrains Mono, monospace' }}>
                {tok.slice(1, -1)}
              </code>
            );
          }
          return <Fragment key={tIdx}>{tok}</Fragment>;
        })}
      </div>
    );
  });
}

export default function MentorAskAndAnimatePage() {
  const router = useRouter();
  const [mode, setMode] = useState<'solution' | 'socratic'>('solution');
  const [language, setLanguage] = useState<'python' | 'cpp' | 'java'>('python');
  const [inputQuery, setInputQuery] = useState('');
  const [loading, setLoading] = useState(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [sessionId, setSessionId] = useState<string>('mentor-ask-animate');

  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      id: 'welcome',
      role: 'assistant',
      text: 'Ask me any DSA question! In **Full Solution + Animation** mode, I will write runnable code and immediately animate every execution step on the right. You can also ask follow-ups like `"can you give me in C++"` or `"try with [5, 2, 9, 1]"`.',
    },
  ]);

  const [activeCode, setActiveCode] = useState<string>('');
  const [activeInputData, setActiveInputData] = useState<string>('2, 7, 11, 15');
  const [activeTarget, setActiveTarget] = useState<number | undefined>(9);
  const [trace, setTrace] = useState<TracePayload | null>(null);
  const [stepIdx, setStepIdx] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [speed, setSpeed] = useState(1);
  const [voiceOn, setVoiceOn] = useState(false);

  const chatEndRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  const steps: Step[] = useMemo(() => trace?.steps || [], [trace]);
  const currentStep: Step | null = steps.length > 0 ? steps[Math.min(stepIdx, steps.length - 1)] : null;

  // Auto-play loop
  useEffect(() => {
    if (!playing || steps.length === 0) return;
    let cancelled = false;
    const run = async () => {
      const s = steps[Math.min(stepIdx, steps.length - 1)];
      if (voiceOn && s?.narration) {
        setVoiceEnabled(true);
        await speakAsync(s.narration);
      } else {
        await new Promise(r => setTimeout(r, Math.max(450, 1200 / speed)));
      }
      if (cancelled) return;
      if (stepIdx < steps.length - 1) {
        setStepIdx(i => i + 1);
      } else {
        setPlaying(false);
      }
    };
    run();
    return () => {
      cancelled = true;
      cancelNarration();
    };
  }, [playing, stepIdx, steps, speed, voiceOn]);

  const copyCode = (id: string, code: string) => {
    navigator.clipboard?.writeText(code);
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 1500);
  };

  const resetChat = () => {
    setPlaying(false);
    cancelNarration();
    setSessionId(`mentor-${Date.now()}`);
    setMessages([
      {
        id: 'welcome-new',
        role: 'assistant',
        text: 'Started a fresh session! Ask any DSA problem and I will explain, write code, and animate it live.',
      },
    ]);
    setActiveCode('');
    setTrace(null);
    setStepIdx(0);
  };

  const sendPrompt = async (promptText?: string) => {
    const q = (promptText ?? inputQuery).trim();
    if (!q || loading) return;
    if (!promptText) setInputQuery('');

    const userMsg: ChatMessage = { id: `u-${Date.now()}`, role: 'user', text: q };
    setMessages(prev => [...prev, userMsg]);
    setLoading(true);
    setPlaying(false);

    try {
      const res = await api<{
        answer: string;
        code?: string;
        language: 'python' | 'cpp' | 'java';
        algorithm_name: string;
        input_data: string;
        target?: number | null;
        provider_used: string;
        trace?: TracePayload | null;
      }>('/api/mentor/ask-and-animate', {
        method: 'POST',
        body: JSON.stringify({
          query: q,
          language,
          mode,
          session_id: sessionId,
          code: activeCode || undefined,
          input_data: activeInputData || undefined,
          target: activeTarget,
        }),
      });

      if (res.language && res.language !== language) {
        setLanguage(res.language);
      }

      setMessages(prev => [
        ...prev,
        {
          id: `a-${Date.now()}`,
          role: 'assistant',
          text: res.answer,
          code: res.code,
          language: res.language,
          algorithmName: res.algorithm_name,
          provider: res.provider_used,
        },
      ]);

      if (res.code) setActiveCode(res.code);
      if (res.input_data) setActiveInputData(res.input_data);
      if (res.target !== undefined && res.target !== null) setActiveTarget(res.target);
      if (res.trace && res.trace.steps?.length > 0) {
        setTrace(res.trace);
        setStepIdx(0);
      }
    } catch (err) {
      setMessages(prev => [
        ...prev,
        {
          id: `err-${Date.now()}`,
          role: 'assistant',
          text: `Could not reach the AI Mentor backend (${err instanceof Error ? err.message : 'network error'}). Make sure FastAPI is running on port 8000.`,
        },
      ]);
    } finally {
      setLoading(false);
    }
  };

  const simulateBuggyOrEdge = async (variant: 'empty' | 'buggy_bs') => {
    setLoading(true);
    setPlaying(false);
    try {
      const codeToRun =
        variant === 'buggy_bs'
          ? `def buggy_search(arr, target=31):\n    left, right = 0, len(arr) - 1\n    while left < right:\n        mid = (left + right) // 2\n        if arr[mid] == target:\n            return mid\n        if arr[mid] < target:\n            left = mid\n        else:\n            right = mid - 1\n    return -1`
          : activeCode;
      const inp = variant === 'buggy_bs' ? '3, 7, 12, 19, 24, 31' : '5';
      const tgt = variant === 'buggy_bs' ? 31 : activeTarget;
      const lang = variant === 'buggy_bs' ? 'python' : language;

      const vis = await api<TracePayload>('/api/ai/visualize-code', {
        method: 'POST',
        body: JSON.stringify({
          code: codeToRun,
          language: lang,
          input_data: inp,
          target: tgt,
          algorithm_name: variant === 'buggy_bs' ? 'Buggy Binary Search (left = mid)' : trace?.algorithm_name || 'Edge Case Test',
        }),
      });
      setTrace(vis);
      setStepIdx(0);
      setMessages(prev => [
        ...prev,
        {
          id: `sim-${Date.now()}`,
          role: 'assistant',
          text:
            variant === 'buggy_bs'
              ? 'Simulated **buggy Binary Search (`left = mid`)**. Step through to watch the search space stall and trigger `🔴 FAILURE TRACE`!'
              : `Re-ran animation on **single-element edge input [${inp}]**.`,
          code: variant === 'buggy_bs' ? codeToRun : undefined,
          language: lang,
        },
      ]);
    } catch {
      /* ignore */
    } finally {
      setLoading(false);
    }
  };

  const handoffTo = (dest: '/practice' | '/playground/debugger') => {
    if (!activeCode) return;
    saveExecutionSession({
      language,
      code: activeCode,
      input: activeInputData,
      target: activeTarget,
      trace: trace
        ? { ...trace, events: normalizeTrace(trace.steps.map((s, i) => ({ ...s, step: s.step ?? i + 1 }))) }
        : { algorithm_name: 'Mentor Solution', language, steps: [], provider_used: 'mentor', explanation_summary: '' },
      selectedStep: stepIdx,
      source: 'animator',
    });
    router.push(dest);
  };

  return (
    <div className="page-container">
      <header style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: 12, marginBottom: 16 }}>
        <div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <Sparkles size={22} color="#7c86f8" />
            <span className="eyebrow">ASK &amp; ANIMATE • CONVERSATIONAL CODING MENTOR</span>
          </div>
          <h1 className="heading-xl" style={{ margin: '6px 0 4px' }}>AI Mentor</h1>
          <p className="body-text" style={{ fontSize: 13 }}>
            Ask any DSA question — get explanations, runnable code, and an instant interactive execution animation.
          </p>
        </div>

        <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
          <div style={{ display: 'flex', background: '#0b101a', border: '1px solid #1e2637', borderRadius: 8, padding: 3 }}>
            <button
              onClick={() => setMode('solution')}
              className={mode === 'solution' ? 'btn-primary' : 'btn-secondary'}
              style={{ fontSize: 11, padding: '5px 10px', border: 'none' }}
            >
              ✨ Full Solution + Animation
            </button>
            <button
              onClick={() => setMode('socratic')}
              className={mode === 'socratic' ? 'btn-primary' : 'btn-secondary'}
              style={{ fontSize: 11, padding: '5px 10px', border: 'none' }}
            >
              🧭 Socratic Guide
            </button>
          </div>

          <select
            value={language}
            onChange={e => setLanguage(e.target.value as 'python' | 'cpp' | 'java')}
            style={{ background: '#0b101a', border: '1px solid #1e2637', color: '#eef2ff', borderRadius: 8, padding: '6px 10px', fontSize: 12 }}
          >
            <option value="python">Python</option>
            <option value="cpp">C++</option>
            <option value="java">Java</option>
          </select>
        </div>
      </header>

      <div style={{ display: 'grid', gridTemplateColumns: 'minmax(320px, 1fr) minmax(380px, 1.25fr)', gap: 16, alignItems: 'start' }}>
        {/* LEFT: ChatGPT-Style Conversation Pane */}
        <div className="panel" style={{ display: 'flex', flexDirection: 'column', height: '76vh', minHeight: 540 }}>
          <div className="panel-header" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <span style={{ display: 'flex', alignItems: 'center', gap: 6, fontWeight: 600, fontSize: 13 }}>
              <MessageSquare size={14} color="#7c86f8" /> Mentor Chat
            </span>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <span className="eyebrow">{mode === 'solution' ? 'CODE + TRACE' : 'HINT MODE'}</span>
              <button
                onClick={resetChat}
                className="btn-secondary"
                style={{ fontSize: 10.5, padding: '3px 8px' }}
                title="Start New Chat"
              >
                <Trash2 size={11} /> New Chat
              </button>
            </div>
          </div>

          <div style={{ flex: 1, overflowY: 'auto', padding: 14, display: 'flex', flexDirection: 'column', gap: 12 }}>
            {messages.map(m => (
              <div
                key={m.id}
                style={{
                  alignSelf: m.role === 'user' ? 'flex-end' : 'flex-start',
                  maxWidth: '94%',
                  background: m.role === 'user' ? 'rgba(124, 134, 248, 0.16)' : '#080b12',
                  border: m.role === 'user' ? '1px solid #7c86f8' : '1px solid #1e2637',
                  borderRadius: 10,
                  padding: '10px 12px',
                  fontSize: 12.5,
                  color: '#d8deee',
                }}
              >
                {m.algorithmName && (
                  <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 6, fontSize: 10, color: '#9da7ff' }}>
                    <b>{m.algorithmName}</b>
                    {m.provider && <span style={{ color: '#64748b' }}>via {m.provider}</span>}
                  </div>
                )}
                <div style={{ lineHeight: 1.55 }}>{renderFormattedText(m.text)}</div>
                {m.code && (
                  <div style={{ marginTop: 10, border: '1px solid #1e2637', borderRadius: 8, overflow: 'hidden', background: '#05070c' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '5px 10px', background: '#0b101a', borderBottom: '1px solid #1e2637', fontSize: 10, color: '#8e98ae' }}>
                      <span style={{ textTransform: 'uppercase', fontWeight: 700 }}>{m.language || language}</span>
                      <button
                        onClick={() => copyCode(m.id, m.code!)}
                        style={{ background: 'transparent', border: 'none', color: '#9da7ff', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: 4, fontSize: 10 }}
                      >
                        {copiedId === m.id ? <><Check size={11} color="#64d98b" /> Copied</> : <><Copy size={11} /> Copy</>}
                      </button>
                    </div>
                    <pre style={{
                      margin: 0,
                      padding: 10,
                      fontSize: 11,
                      fontFamily: 'JetBrains Mono, monospace',
                      color: '#c7d2fe',
                      overflowX: 'auto',
                    }}>
                      <code>{m.code}</code>
                    </pre>
                  </div>
                )}
              </div>
            ))}
            {loading && (
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 12, color: '#9da7ff', padding: 6 }}>
                <Loader2 size={14} className="animate-spin" /> Generating code &amp; capturing execution trace...
              </div>
            )}
            <div ref={chatEndRef} />
          </div>

          {/* Starter Prompt Chips */}
          <div style={{ padding: '6px 12px', display: 'flex', gap: 6, flexWrap: 'wrap', borderTop: '1px solid #1e2637' }}>
            {STARTER_PROMPTS.map(p => (
              <button
                key={p}
                onClick={() => sendPrompt(p)}
                className="chip"
                style={{ fontSize: 10.5, padding: '3px 8px', cursor: 'pointer' }}
              >
                {p}
              </button>
            ))}
          </div>

          {/* Input Bar */}
          <form
            onSubmit={e => {
              e.preventDefault();
              sendPrompt();
            }}
            style={{ padding: 12, borderTop: '1px solid #1e2637', display: 'flex', gap: 8 }}
          >
            <input
              type="text"
              value={inputQuery}
              onChange={e => setInputQuery(e.target.value)}
              placeholder="Ask any DSA question or follow-up (e.g. 'give me in C++')..."
              style={{
                flex: 1,
                background: '#080b12',
                border: '1px solid #1e2637',
                borderRadius: 8,
                color: '#eef2ff',
                padding: '9px 12px',
                fontSize: 12.5,
              }}
            />
            <button type="submit" disabled={loading || !inputQuery.trim()} className="btn-primary" style={{ padding: '8px 14px' }}>
              <Send size={14} /> Ask
            </button>
          </form>
        </div>

        {/* RIGHT: Live Animated Execution Canvas + Synchronized Code & Variables */}
        <div className="panel" style={{ display: 'flex', flexDirection: 'column', minHeight: 540 }}>
          <div className="panel-header" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <Rocket size={15} color="#64d98b" />
              <span style={{ fontWeight: 600, fontSize: 13 }}>
                {trace ? trace.algorithm_name : 'Live Animation Canvas'}
              </span>
              {trace?.complexity && (
                <span style={{ fontSize: 10, color: '#9da7ff', background: 'rgba(124,134,248,0.1)', border: '1px solid #1e2637', padding: '2px 6px', borderRadius: 4 }}>
                  {trace.complexity.time} · {trace.complexity.space}
                </span>
              )}
            </div>
            {activeCode && (
              <div style={{ display: 'flex', gap: 6 }}>
                <button onClick={() => handoffTo('/practice')} className="btn-secondary" style={{ fontSize: 11, padding: '4px 8px' }}>
                  <Code2 size={12} /> Code Lab
                </button>
                <button onClick={() => handoffTo('/playground/debugger')} className="btn-secondary" style={{ fontSize: 11, padding: '4px 8px' }}>
                  <Bug size={12} /> Debugger
                </button>
              </div>
            )}
          </div>

          {currentStep && trace ? (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 12, padding: 12 }}>
              <VisualCanvas
                step={currentStep}
                algId="mentor_custom"
                currentCodeLine={trace.code_lines[(currentStep.line || 1) - 1]}
                traceMode={trace.trace_mode}
                traceBadge={trace.trace_badge}
                operationsSummary={trace.operations_summary}
                warnings={trace.warnings}
              />

              {/* Clickable Step Timeline */}
              <div style={{ display: 'flex', gap: 4, flexWrap: 'wrap', alignItems: 'center' }}>
                {steps.map((_, i) => (
                  <button
                    key={i}
                    onClick={() => { setPlaying(false); setStepIdx(i); }}
                    style={{
                      minWidth: 26,
                      height: 24,
                      borderRadius: 5,
                      fontSize: 10.5,
                      fontWeight: 700,
                      cursor: 'pointer',
                      border: i === stepIdx ? '1px solid #7c86f8' : '1px solid #1e2637',
                      background: i === stepIdx ? '#7c86f8' : i < stepIdx ? 'rgba(100,217,139,0.12)' : '#080b12',
                      color: i === stepIdx ? '#080b12' : i < stepIdx ? '#64d98b' : '#8e98ae',
                    }}
                  >
                    {i + 1}
                  </button>
                ))}
              </div>

              {/* Playback Controls */}
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 8, background: '#080b12', border: '1px solid #1e2637', borderRadius: 10, padding: '8px 12px' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                  <button
                    className="btn-secondary"
                    aria-label="Restart"
                    onClick={() => { setPlaying(false); setStepIdx(0); }}
                    style={{ padding: '5px 8px' }}
                  >
                    <RotateCcw size={13} />
                  </button>
                  <button
                    className="btn-secondary"
                    aria-label="Previous step"
                    onClick={() => { setPlaying(false); setStepIdx(i => Math.max(0, i - 1)); }}
                    style={{ padding: '5px 8px' }}
                  >
                    <SkipBack size={13} />
                  </button>
                  <button
                    className="btn-primary"
                    aria-label={playing ? 'Pause' : 'Play'}
                    onClick={() => setPlaying(p => !p)}
                    style={{ padding: '5px 12px', fontSize: 12 }}
                  >
                    {playing ? <Pause size={13} /> : <Play size={13} />} {playing ? 'Pause' : 'Play'}
                  </button>
                  <button
                    className="btn-secondary"
                    aria-label="Next step"
                    onClick={() => { setPlaying(false); setStepIdx(i => Math.min(steps.length - 1, i + 1)); }}
                    style={{ padding: '5px 8px' }}
                  >
                    <SkipForward size={13} />
                  </button>
                </div>

                <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 11, color: '#8e98ae' }}>
                  <span>Step {stepIdx + 1} / {steps.length}</span>
                  <select
                    value={speed}
                    onChange={e => setSpeed(Number(e.target.value))}
                    style={{ background: '#0b101a', border: '1px solid #1e2637', color: '#eef2ff', borderRadius: 6, padding: '3px 6px', fontSize: 11 }}
                  >
                    <option value={0.5}>0.5x</option>
                    <option value={1}>1x</option>
                    <option value={1.5}>1.5x</option>
                    <option value={2}>2x</option>
                  </select>
                  <button
                    className="btn-secondary"
                    onClick={() => setVoiceOn(v => !v)}
                    style={{ padding: '4px 8px', fontSize: 11 }}
                    title="Toggle Voice Narration"
                  >
                    {voiceOn ? <Volume2 size={13} color="#64d98b" /> : <VolumeX size={13} />}
                  </button>
                </div>
              </div>

              {/* Synchronized Source Code & Variables */}
              <div style={{ display: 'grid', gridTemplateColumns: '1.3fr 1fr', gap: 10 }}>
                <div style={{ background: '#080b12', border: '1px solid #1e2637', borderRadius: 8, padding: 8, maxHeight: 170, overflowY: 'auto', fontFamily: 'JetBrains Mono, monospace', fontSize: 11 }}>
                  <div className="eyebrow" style={{ marginBottom: 4 }}>SYNCHRONIZED CODE (LINE {currentStep.line})</div>
                  {trace.code_lines.map((lineText, lIdx) => {
                    const isCur = lIdx + 1 === currentStep.line;
                    return (
                      <div
                        key={lIdx}
                        style={{
                          display: 'flex',
                          gap: 8,
                          padding: '1px 6px',
                          borderRadius: 4,
                          background: isCur ? 'rgba(124,134,248,0.18)' : 'transparent',
                          color: isCur ? '#eef2ff' : '#8e98ae',
                        }}
                      >
                        <span style={{ color: isCur ? '#7c86f8' : '#475569', minWidth: 16 }}>{isCur ? '▶' : lIdx + 1}</span>
                        <span style={{ whiteSpace: 'pre' }}>{lineText || ' '}</span>
                      </div>
                    );
                  })}
                </div>

                <div style={{ background: '#080b12', border: '1px solid #1e2637', borderRadius: 8, padding: 8, maxHeight: 170, overflowY: 'auto' }}>
                  <div className="eyebrow" style={{ marginBottom: 6 }}>VARIABLES &amp; STEP NOTE</div>
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: 5, marginBottom: 8 }}>
                    {Object.entries(currentStep.vars || {}).map(([k, v]) => (
                      <span key={k} style={{ fontSize: 10.5, fontFamily: 'JetBrains Mono, monospace', background: '#111726', border: '1px solid #1e2637', borderRadius: 5, padding: '2px 6px', color: '#c7d2fe' }}>
                        <b style={{ color: '#7c86f8' }}>{k}</b>={String(v)}
                      </span>
                    ))}
                  </div>
                  <div style={{ fontSize: 11, color: '#94a3b8', lineHeight: 1.4 }}>{currentStep.message}</div>
                </div>
              </div>

              {/* Context-aware step & failure chips */}
              <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                <button
                  className="btn-secondary"
                  style={{ fontSize: 11, padding: '5px 10px' }}
                  onClick={() =>
                    sendPrompt(
                      `Explain step ${stepIdx + 1} (line ${currentStep.line}) where variables are ${JSON.stringify(currentStep.vars)}: why does this happen?`
                    )
                  }
                >
                  <HelpCircle size={12} /> Ask AI about Step {stepIdx + 1}
                </button>
                <button
                  className="btn-secondary"
                  style={{ fontSize: 11, padding: '5px 10px' }}
                  onClick={() => simulateBuggyOrEdge('empty')}
                >
                  Test 1-Element Edge Case
                </button>
                <button
                  className="btn-secondary"
                  style={{ fontSize: 11, padding: '5px 10px', borderColor: '#ef4444', color: '#fca5a5' }}
                  onClick={() => simulateBuggyOrEdge('buggy_bs')}
                >
                  Simulate Buggy Binary Search
                </button>
              </div>
            </div>
          ) : (
            <div style={{ padding: 48, textAlign: 'center', color: '#64748b', fontSize: 13 }}>
              Ask any question on the left (or click a starter prompt) to watch the live execution animation here.
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
