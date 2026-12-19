import React, { useEffect, useRef, useState } from 'react';
import { CheckCircle2, Mic, Send, ShieldAlert, XCircle } from 'lucide-react';
import { BounceDots, NeuralMesh, SparklePulse, WaveEqualizer } from '../components/Loaders';
import { api } from '../lib/api';
import { useRobotStore } from '../lib/store';
import type { ActiveTask, AssistantMessage } from '../lib/types';

const quickPrompts = [
  'What is my battery level?',
  'Look around and find a chair',
  'Go forward a bit',
  'Move forward at 20% for 0.4 seconds',
  'Check motor status',
  'Stop',
];

export const AssistantPage: React.FC = () => {
  const assistantState = useRobotStore((s) => s.assistantState);
  const storeTask = useRobotStore((s) => s.activeTask);
  const setActiveTask = useRobotStore((s) => s.setActiveTask);
  const robotStatus = useRobotStore((s) => s.robotStatus);

  const [messages, setMessages] = useState<AssistantMessage[]>([]);
  const [provider, setProvider] = useState<string>('offline_rule_based');
  const [input, setInput] = useState('');
  const [busy, setBusy] = useState(false);
  const [listening, setListening] = useState(false);
  const bottomRef = useRef<HTMLDivElement>(null);

  const toggleVoiceListen = () => {
    const win = window as unknown as {
      SpeechRecognition?: new () => {
        lang: string;
        interimResults: boolean;
        onresult: ((e: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null;
        onerror: (() => void) | null;
        onend: (() => void) | null;
        start: () => void;
      };
      webkitSpeechRecognition?: new () => {
        lang: string;
        interimResults: boolean;
        onresult: ((e: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null;
        onerror: (() => void) | null;
        onend: (() => void) | null;
        start: () => void;
      };
    };
    const Rec = win.SpeechRecognition || win.webkitSpeechRecognition;
    if (!Rec) {
      setMessages((prev) => [
        ...prev,
        {
          role: 'assistant',
          text: 'Browser SpeechRecognition is not available here. Type your command or use the Pi microphone service.',
          timestamp: Date.now() / 1000,
        },
      ]);
      return;
    }
    const recognition = new Rec();
    recognition.lang = 'en-US';
    recognition.interimResults = false;
    recognition.onresult = (event) => {
      const transcript = event.results?.[0]?.[0]?.transcript;
      if (transcript) void sendText(transcript);
    };
    recognition.onerror = () => setListening(false);
    recognition.onend = () => setListening(false);
    setListening(true);
    recognition.start();
  };

  const task: ActiveTask | null = storeTask ?? robotStatus?.active_task ?? null;

  useEffect(() => {
    api
      .getAssistantHistory()
      .then((res) => {
        setProvider(res.provider);
        setMessages(res.messages);
        setActiveTask(res.task);
      })
      .catch(() => {});
  }, [setActiveTask]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  const sendText = async (raw: string) => {
    const text = raw.trim();
    if (!text || busy) return;
    setInput('');
    setBusy(true);
    setMessages((prev) => [...prev, { role: 'user', text, timestamp: Date.now() / 1000 }]);
    try {
      const res = await api.sendAssistantMessage(text);
      setProvider(res.provider);
      setActiveTask(res.task);
      setMessages((prev) => [
        ...prev,
        {
          role: 'assistant',
          text: res.reply,
          timestamp: Date.now() / 1000,
          provider: res.provider,
          needs_clarification: res.needs_clarification,
          tool_calls: res.tool_calls,
        },
      ]);
      // Optional browser TTS feedback when supported
      if ('speechSynthesis' in window && res.reply) {
        try {
          window.speechSynthesis.cancel();
          const utter = new SpeechSynthesisUtterance(res.reply);
          utter.rate = 1.05;
          window.speechSynthesis.speak(utter);
        } catch {
          // Ignore browser TTS restrictions
        }
      }
    } catch (err) {
      setMessages((prev) => [
        ...prev,
        {
          role: 'assistant',
          text: `Error: ${err instanceof Error ? err.message : 'Request failed'}`,
          timestamp: Date.now() / 1000,
        },
      ]);
    } finally {
      setBusy(false);
    }
  };

  const handleCancelTask = async () => {
    const res = await api.cancelAssistantTask();
    setActiveTask(res.task);
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h1 className="text-xl font-semibold text-slate-100 flex items-center gap-2">
            <SparklePulse className="w-5 h-5" color="#0A84FF" />
            AI Assistant
          </h1>
          <p className="text-xs text-slate-400">
            Allow-listed tool calling with SafetySupervisor enforcement. Never fabricates missing sensors.
          </p>
        </div>
        <div className="flex items-center gap-2 text-[11px] font-mono">
          <span className="px-2.5 py-1 rounded-full bg-surface-2 border border-slate-700 text-slate-300 uppercase">
            {provider}
          </span>
          <span
            className={`px-2.5 py-1 rounded-full border uppercase inline-flex items-center gap-2 ${
              busy || listening || assistantState === 'thinking'
                ? 'bg-[#0A84FF]/15 border-[#0A84FF]/40 text-[#64B5FF]'
                : 'bg-white/[0.06] border-white/10 text-white/55'
            }`}
          >
            <WaveEqualizer active={busy || listening || assistantState === 'thinking'} color="#64B5FF" />
            <span>{listening ? 'listening' : busy ? 'thinking' : assistantState}</span>
          </span>
        </div>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-3 gap-5">
        {/* Chat Panel */}
        <div className="xl:col-span-2 apple-card flex flex-col h-[540px] overflow-hidden">
          <div className="flex-1 overflow-y-auto p-4 space-y-4">
            {messages.length === 0 && (
              <div className="text-sm text-white/50 text-center py-10 space-y-3 flex flex-col items-center">
                <NeuralMesh className="w-20 h-14" color="#0A84FF" />
                <p>Ask about battery, motor health, camera detections, or give a safe bounded command.</p>
                <p className="text-xs text-white/35">Try &ldquo;go forward a bit&rdquo; to see ambiguity protection in action.</p>
              </div>
            )}

            {messages.map((m, idx) => (
              <div key={idx} className={`flex flex-col ${m.role === 'user' ? 'items-end' : 'items-start'} gap-1.5`}>
                <div
                  className={`max-w-[85%] rounded-2xl px-4 py-2.5 text-sm ${
                    m.role === 'user'
                      ? 'bg-cyan-500/20 border border-cyan-500/40 text-cyan-50'
                      : m.needs_clarification
                        ? 'bg-amber-950/40 border border-amber-500/40 text-amber-100'
                        : 'bg-surface-2 border border-slate-800 text-slate-100'
                  }`}
                >
                  {m.text}
                </div>

                {/* Tool call traces */}
                {m.tool_calls && m.tool_calls.length > 0 && (
                  <div className="max-w-[85%] space-y-1.5 w-full">
                    {m.tool_calls.map((tc, tIdx) => (
                      <div
                        key={tIdx}
                        className={`rounded-lg border px-3 py-2 text-[11px] font-mono ${
                          tc.approved
                            ? 'border-cyan-500/30 bg-cyan-950/20 text-cyan-200'
                            : 'border-red-500/40 bg-red-950/30 text-red-200'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2 font-semibold">
                          <span className="flex items-center gap-1.5">
                            {tc.approved ? (
                              <CheckCircle2 className="w-3.5 h-3.5 text-cyan-400" />
                            ) : (
                              <ShieldAlert className="w-3.5 h-3.5 text-red-400" />
                            )}
                            {tc.tool}({JSON.stringify(tc.arguments)})
                          </span>
                          <span className="uppercase">{tc.approved ? 'APPROVED' : 'REJECTED'}</span>
                        </div>
                        {tc.reason && <div className="mt-1 text-slate-300 font-sans">{tc.reason}</div>}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            ))}
            {busy && (
              <div className="flex items-start">
                <div className="apple-subcard px-4 py-3 inline-flex items-center gap-2 text-xs text-white/60">
                  <BounceDots color="#64B5FF" />
                  <span>Thinking</span>
                </div>
              </div>
            )}
            <div ref={bottomRef} />
          </div>

          {/* Quick prompts */}
          <div className="px-3 py-2 border-t border-slate-800/80 flex gap-1.5 overflow-x-auto">
            {quickPrompts.map((p) => (
              <button
                key={p}
                type="button"
                disabled={busy}
                onClick={() => void sendText(p)}
                className="shrink-0 px-2.5 py-1 rounded-full text-[11px] bg-surface-2 hover:bg-surface-3 border border-slate-700 text-slate-300"
              >
                {p}
              </button>
            ))}
          </div>

          {/* Input Bar */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              void sendText(input);
            }}
            className="p-3 border-t border-slate-800 flex items-center gap-2"
          >
            <button
              type="button"
              onClick={toggleVoiceListen}
              title="Push-to-talk voice (Web Speech API)"
              disabled={busy}
              className={`h-11 w-11 shrink-0 rounded-lg border flex items-center justify-center transition ${
                listening
                  ? 'border-red-400 bg-red-500/20 text-red-300 animate-pulse'
                  : 'border-slate-700 bg-surface-2 hover:border-cyan-500/50 text-cyan-300'
              }`}
            >
              <Mic className="w-4 h-4" />
            </button>
            <input
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Ask status, battery, camera, or give a command…"
              className="flex-1 h-11 px-3 rounded-lg bg-surface-2 border border-slate-700 text-sm text-slate-100 focus:outline-none focus:border-cyan-400"
            />
            <button
              type="submit"
              disabled={busy || !input.trim()}
              className="h-11 px-4 rounded-full apple-btn-primary disabled:opacity-40 font-semibold text-sm flex items-center gap-1.5"
            >
              <Send className="w-4 h-4" />
              <span className="hidden sm:inline">Send</span>
            </button>
          </form>
        </div>

        {/* Active Task Card */}
        <div className="apple-card p-6 space-y-4 h-fit">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-sm font-semibold text-slate-200">Active Task</h2>
            <span
              className={`text-[10px] font-mono uppercase px-2 py-0.5 rounded-full border ${
                task?.status === 'running'
                  ? 'bg-cyan-500/15 border-cyan-500/40 text-cyan-300'
                  : task?.status === 'paused'
                    ? 'bg-amber-500/15 border-amber-500/40 text-amber-300'
                    : task?.status === 'done'
                      ? 'bg-emerald-500/15 border-emerald-500/40 text-emerald-300'
                      : 'bg-surface-2 border-slate-700 text-slate-400'
              }`}
            >
              {task?.status ?? 'idle'}
            </span>
          </div>

          <p className="text-sm font-medium text-slate-100">{task?.title ?? 'No active task'}</p>

          {task?.steps && task.steps.length > 0 && (
            <ol className="space-y-2 text-xs">
              {task.steps.map((step, i) => {
                const done = task.status === 'done' || i < task.current_step;
                const active = task.status === 'running' && i === task.current_step;
                return (
                  <li
                    key={i}
                    className={`rounded-lg border px-3 py-2 flex items-center gap-2 ${
                      done
                        ? 'border-cyan-500/30 bg-cyan-950/20 text-cyan-200'
                        : active
                          ? 'border-amber-500/40 bg-amber-950/20 text-amber-200'
                          : 'border-slate-800 bg-surface-2 text-slate-400'
                    }`}
                  >
                    <span className="font-mono text-[10px]">{i + 1}.</span>
                    <span>{step}</span>
                  </li>
                );
              })}
            </ol>
          )}

          {task?.note && <p className="text-xs text-slate-400">{task.note}</p>}

          <button
            type="button"
            onClick={() => void handleCancelTask()}
            className="w-full h-10 rounded-full apple-btn-danger text-xs font-semibold flex items-center justify-center gap-1.5"
          >
            <XCircle className="w-4 h-4" />
            Cancel Task &amp; Stop
          </button>
        </div>
      </div>
    </div>
  );
};
