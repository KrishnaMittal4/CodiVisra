'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import {
  Sparkles, Send, Play, Pause, SkipBack, SkipForward, RotateCcw,
  Volume2, VolumeX, Code2, Bug, Rocket, MessageSquare, HelpCircle, Loader2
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
  'How does Binary Search work on [3, 7, 12, 19, 24, 31]?',
  'Show Array Insertion with right-to-left shifting',
  'Trace Insertion Sort step by step',
];

export default function MentorAskAndAnimatePage() {
  const router = useRouter();
  const [mode, setMode] = useState<'solution' | 'socratic'>('solution');
  const [language, setLanguage] = useState<'python' | 'cpp' | 'java'>('python');
  const [inputQuery, setInputQuery] = useState('');
  const [loading, setLoading] = useState(false);

  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      id: 'welcome',
      role: 'assistant',
      text: 'Ask me any DSA question! In **Full Solution + Animation** mode, I will write runnable code and immediately animate every execution step on the right. Switch to **Socratic Guide** if you prefer progressive hints.',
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
          session_id: 'mentor-ask-animate',
          code: activeCode || undefined,
          input_data: activeInputData || undefined,
          target: activeTarget,
        }),
      });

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
        <div className="panel" style={{ display: 'flex', flexDirection: 'column', height: '74vh', minHeight: 520 }}>
          <div className="panel-header" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <span style={{ display: 'flex', alignItems: 'center', gap: 6, fontWeight: 600, fontSize: 13 }}>
              <MessageSquare size={14} color="#7c86f8" /> Mentor Chat
            </span>
            <span className="eyebrow">{mode === 'solution' ? 'CODE + TRACE' : 'HINT MODE'}</span>
          </div>

          <div style={{ flex: 1, overflowY: 'auto', padding: 14, display: 'flex', flexDirection: 'column', gap: 12 }}>
            {messages.map(m => (
              <div
                key={m.id}
                style={{
                  alignSelf: m.role === 'user' ? 'flex-end' : 'flex-start',
                  maxWidth: '92%',
                  background: m.role === 'user' ? 'rgba(124, 134, 248, 0.16)' : '#080b12',
                  border: m.role === 'user' ? '1px solid #7c86f8' : '1px solid #1e2637',
                  borderRadius: 10,
                  padding: '10px 12px',
                  fontSize: 12.5,
                  color: '#eef2ff',
                }}
              >
                {m.algorithmName && (
                  <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 6, fontSize: 10, color: '#9da7ff' }}>
                    <b>{m.algorithmName}</b>
                    {m.provider && <span style={{ color: '#64748b' }}>via {m.provider}</span>}
                  </div>
                )}
                <div style={{ whiteSpace: 'pre-wrap', lineHeight: 1.5 }}>{m.text}</div>
                {m.code && (
                  <pre style={{
                    marginTop: 10,
                    padding: 10,
                    background: '#05070c',
                    border: '1px solid #1e2637',
                    borderRadius: 8,
                    fontSize: 11,
                    fontFamily: 'JetBrains Mono, monospace',
                    color: '#c7d2fe',
                    overflowX: 'auto',
                  }}>
                    <code>{m.code}</code>
                  </pre>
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
              placeholder="Ask any DSA question (e.g. 'Solve Two Sum and animate it')..."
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

        {/* RIGHT: Live Animated Execution Canvas */}
        <div className="panel" style={{ display: 'flex', flexDirection: 'column', minHeight: 520 }}>
          <div className="panel-header" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <Rocket size={15} color="#64d98b" />
              <span style={{ fontWeight: 600, fontSize: 13 }}>
                {trace ? trace.algorithm_name : 'Live Animation Canvas'}
              </span>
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
