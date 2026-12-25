import { useEffect, useRef, useState } from 'react';
import {
  ArrowRight,
  Bot,
  Code2,
  Cpu,
  FileSearch,
  FileText,
  GitBranch,
  Layers,
  ShieldCheck,
  Sparkles,
  Zap,
} from 'lucide-react';
import { AuthModal } from './AuthModal';
import type { GoogleUser } from '../hooks/useAuth';

interface LandingPageProps {
  onEnter: () => void;
  onLogin: (user: GoogleUser) => void;
}

const RAG_PIPELINE = [
  {
    step: '01',
    title: 'FastEmbed ONNX',
    spec: '384-d all-MiniLM-L6-v2',
    detail: 'Zero-PyTorch ONNX embeddings for low-latency query & PDF chunk vectorization.',
    icon: Cpu,
  },
  {
    step: '02',
    title: 'Hybrid RRF (k=60)',
    spec: 'Pinecone + In-Memory BM25',
    detail: 'Fuses dense semantic similarity with exact keyword matching across interview archives.',
    icon: Layers,
  },
  {
    step: '03',
    title: 'Company-Scoped Reranker',
    spec: 'Bigram + Position Scoring',
    detail: 'Isolates company context (TCS, Infosys, IBM, Wipro) and outputs page-level PDF citations.',
    icon: FileSearch,
  },
  {
    step: '04',
    title: 'Ephemeral RAM Store',
    spec: '2h TTL · SHA-256 Token',
    detail: 'Private 15 MB PDF uploads with isolated memory, SSE streaming, and injection guards.',
    icon: ShieldCheck,
  },
];

const MODULES = [
  {
    icon: Bot,
    badge: 'SSE Streaming',
    title: 'RAG AI Assistant',
    points: [
      'Real-time token streaming via Groq',
      'Live per-stage pipeline latency telemetry',
      'Quote-to-ask selection & Markdown export',
    ],
  },
  {
    icon: Zap,
    badge: 'PDF Intelligence',
    title: 'Quiz & Flashcards',
    points: [
      'Auto-generated MCQs from uploaded PDFs',
      'Interactive flip-card active recall mode',
      'Instant answer explanations & retry flow',
    ],
  },
  {
    icon: FileText,
    badge: 'Role-Targeted',
    title: 'AI Resume Scorer',
    points: [
      'Evaluates PDF resumes against target SDE roles',
      'Structured scoring, strengths & missing skills',
      'Actionable bullet-level improvement feedback',
    ],
  },
  {
    icon: GitBranch,
    badge: 'OAuth 2.0 + Tracker',
    title: 'GitHub & LeetCode Hub',
    points: [
      'Fernet-encrypted GitHub OAuth & 15m cached feed',
      'Unified contribution + daily solve heatmap',
      'DSA topic mastery & 17+ curated prep links',
    ],
  },
];

const TELEMETRY_PREVIEW = [
  { label: 'Query Embedding', value: 'FastEmbed ONNX', ms: '12 ms' },
  { label: 'Dense + BM25 Search', value: 'Pinecone + Sparse', ms: '34 ms' },
  { label: 'RRF Fusion & Rerank', value: 'k=60 · Company Filter', ms: '4 ms' },
  { label: 'LLM Stream', value: 'Groq SSE · Page Cited', ms: 'Live' },
];

export function LandingPage({ onEnter, onLogin }: LandingPageProps) {
  const [authOpen, setAuthOpen] = useState(false);
  const [heroReady, setHeroReady] = useState(false);
  const [ragVisible, setRagVisible] = useState(false);
  const [modulesVisible, setModulesVisible] = useState(false);
  const ragRef = useRef<HTMLDivElement>(null);
  const modulesRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const t = setTimeout(() => setHeroReady(true), 60);
    return () => clearTimeout(t);
  }, []);

  useEffect(() => {
    const observe = (ref: React.RefObject<HTMLDivElement | null>, setter: (v: boolean) => void) => {
      const el = ref.current;
      if (!el) return () => {};
      const obs = new IntersectionObserver(
        ([entry]) => {
          if (entry.isIntersecting) setter(true);
        },
        { threshold: 0.1 }
      );
      obs.observe(el);
      return () => obs.disconnect();
    };
    const c1 = observe(ragRef, setRagVisible);
    const c2 = observe(modulesRef, setModulesVisible);
    return () => {
      c1();
      c2();
    };
  }, []);

  function handleLogin(user: GoogleUser) {
    onLogin(user);
    setAuthOpen(false);
  }

  return (
    <div className="min-h-screen bg-[#F4F5F8] text-slate-900 overflow-x-hidden font-sans selection:bg-rose-500/20 selection:text-rose-700">
      {/* ── Navbar ── */}
      <nav className="fixed top-0 inset-x-0 z-50 bg-white/85 backdrop-blur-lg border-b border-slate-200/80">
        <div className="max-w-6xl mx-auto px-4 sm:px-8 h-16 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-xl bg-rose-600 text-white flex items-center justify-center font-black text-sm shadow-sm">
              P
            </div>
            <span className="text-base sm:text-lg font-bold tracking-tight text-slate-900">
              Placement-Prep <span className="text-rose-600">AI</span>
            </span>
          </div>

          <div className="flex items-center gap-2 sm:gap-3">
            <button
              onClick={() => setAuthOpen(true)}
              className="text-xs sm:text-sm font-semibold text-slate-600 hover:text-slate-900 px-3 py-2 rounded-xl hover:bg-slate-100 transition-colors"
            >
              Sign in
            </button>
            <button
              onClick={onEnter}
              className="inline-flex items-center gap-1.5 text-xs sm:text-sm font-semibold bg-slate-900 hover:bg-rose-600 text-white px-4 py-2 rounded-xl transition-all duration-200 shadow-sm active:scale-95"
            >
              Open Workspace
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </nav>

      {/* ── Hero ── */}
      <section className="relative pt-28 pb-16 sm:pt-36 sm:pb-24 px-4 sm:px-8 overflow-hidden">
        {/* Ambient Mesh */}
        <div className="absolute inset-0 pointer-events-none overflow-hidden">
          <div className="absolute -top-24 -left-24 w-96 h-96 bg-rose-200/45 rounded-full blur-3xl animate-[floatSlow_9s_ease-in-out_infinite]" />
          <div className="absolute top-12 -right-24 w-96 h-96 bg-indigo-200/40 rounded-full blur-3xl animate-[floatSlow_11s_ease-in-out_infinite_1.5s]" />
        </div>

        <div
          className={`relative z-10 max-w-6xl mx-auto grid lg:grid-cols-[1.15fr_0.85fr] gap-10 lg:gap-12 items-center transition-all duration-700 ease-out ${
            heroReady ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-6'
          }`}
        >
          {/* Left: Core Value Prop */}
          <div className="text-left">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white border border-slate-200 shadow-2xs text-[11px] font-semibold text-slate-700 mb-6">
              <Sparkles className="w-3.5 h-3.5 text-rose-600" />
              <span>Hybrid RAG · Ephemeral PDFs · Readiness Hub</span>
            </div>

            <h1 className="text-4xl sm:text-5xl lg:text-6xl font-extrabold tracking-tight text-slate-900 leading-[1.08] mb-5">
              Hybrid RAG &amp; Engineering{' '}
              <span className="text-rose-600">Placement Suite</span>
            </h1>

            <p className="text-base sm:text-lg text-slate-600 leading-relaxed max-w-xl mb-8">
              Company-scoped interview retrieval with page-level PDF citations, instant quiz &amp; flashcard generation, AI resume scoring, and GitHub/LeetCode analytics.
            </p>

            <div className="flex flex-wrap items-center gap-3 mb-8">
              <button
                onClick={onEnter}
                className="inline-flex items-center gap-2 px-6 py-3.5 bg-rose-600 hover:bg-rose-700 text-white font-semibold rounded-2xl text-sm shadow-md shadow-rose-600/20 hover:shadow-lg hover:-translate-y-0.5 active:scale-95 transition-all duration-200"
              >
                Launch AI Assistant
                <ArrowRight className="w-4 h-4" />
              </button>
              <button
                onClick={() => setAuthOpen(true)}
                className="inline-flex items-center gap-2 px-6 py-3.5 bg-white border border-slate-200 hover:border-slate-300 text-slate-800 font-semibold rounded-2xl text-sm shadow-xs hover:shadow-sm hover:-translate-y-0.5 active:scale-95 transition-all duration-200"
              >
                Sign in with Google
              </button>
            </div>

            {/* Compact Technical Badges */}
            <div className="flex flex-wrap gap-2">
              {['FastEmbed ONNX', 'Pinecone + BM25', 'RRF k=60', 'Groq SSE', 'MongoDB Sync'].map((tag) => (
                <span
                  key={tag}
                  className="text-[11px] font-mono font-medium px-2.5 py-1 rounded-lg bg-white border border-slate-200 text-slate-600"
                >
                  {tag}
                </span>
              ))}
            </div>
          </div>

          {/* Right: Live Pipeline Telemetry Card */}
          <div className="bg-slate-950 text-white rounded-3xl p-5 sm:p-6 border border-slate-800 shadow-[0_24px_60px_-15px_rgba(15,23,42,0.35)]">
            <div className="flex items-center justify-between pb-4 mb-4 border-b border-slate-800">
              <div className="flex items-center gap-2">
                <span className="w-2.5 h-2.5 rounded-full bg-emerald-400 animate-pulse" />
                <span className="text-xs font-mono font-semibold text-slate-200">RAG Pipeline Telemetry</span>
              </div>
              <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-rose-500/15 text-rose-300 border border-rose-500/30">
                v2.0 Engine
              </span>
            </div>

            <div className="space-y-3">
              {TELEMETRY_PREVIEW.map((row, idx) => (
                <div
                  key={row.label}
                  style={{ transitionDelay: `${idx * 90}ms` }}
                  className="flex items-center justify-between gap-3 rounded-2xl bg-slate-900/90 border border-slate-800 px-3.5 py-2.5 hover:border-rose-500/40 transition-colors"
                >
                  <div className="min-w-0">
                    <div className="text-xs font-semibold text-white truncate">{row.label}</div>
                    <div className="text-[11px] font-mono text-slate-400 truncate">{row.value}</div>
                  </div>
                  <span className="text-[11px] font-mono font-semibold text-emerald-400 flex-shrink-0">
                    {row.ms}
                  </span>
                </div>
              ))}
            </div>

            <div className="mt-4 pt-4 border-t border-slate-800 flex items-center justify-between text-[11px] text-slate-400 font-mono">
              <span className="flex items-center gap-1.5">
                <Code2 className="w-3.5 h-3.5 text-rose-400" />
                Recall@5 +60% vs Dense
              </span>
              <span>MRR 0.4729</span>
            </div>
          </div>
        </div>
      </section>

      {/* ── RAG Architecture Section ── */}
      <section ref={ragRef} className="py-16 sm:py-24 px-4 sm:px-8 bg-slate-950 text-white">
        <div className="max-w-6xl mx-auto">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-12">
            <div>
              <span className="text-[11px] font-mono uppercase tracking-widest text-rose-400 font-semibold">
                Retrieval Architecture
              </span>
              <h2 className="text-2xl sm:text-4xl font-bold mt-2 tracking-tight">
                Dual-Store RAG Engine
              </h2>
            </div>
            <p className="text-sm text-slate-400 max-w-md">
              Built for accuracy on company-specific interview archives and private study PDFs.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-5">
            {RAG_PIPELINE.map((item, i) => {
              const Icon = item.icon;
              return (
                <div
                  key={item.step}
                  style={{ transitionDelay: `${i * 80}ms` }}
                  className={`rounded-3xl bg-slate-900 border border-slate-800 p-5 sm:p-6 hover:border-rose-500/50 hover:-translate-y-1 transition-all duration-500 ${
                    ragVisible ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-6'
                  }`}
                >
                  <div className="flex items-center justify-between mb-4">
                    <div className="w-10 h-10 rounded-2xl bg-rose-500/15 border border-rose-500/30 text-rose-400 flex items-center justify-center">
                      <Icon className="w-5 h-5" />
                    </div>
                    <span className="text-xs font-mono font-bold text-slate-500">{item.step}</span>
                  </div>
                  <h3 className="text-base font-bold text-white mb-1">{item.title}</h3>
                  <div className="text-[11px] font-mono text-rose-400 mb-2.5">{item.spec}</div>
                  <p className="text-xs sm:text-sm text-slate-400 leading-relaxed">{item.detail}</p>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* ── Platform Features Grid ── */}
      <section ref={modulesRef} className="py-16 sm:py-24 px-4 sm:px-8 bg-[#F4F5F8]">
        <div className="max-w-6xl mx-auto">
          <div className="mb-12">
            <span className="text-[11px] font-mono uppercase tracking-widest text-rose-600 font-semibold">
              Platform Capabilities
            </span>
            <h2 className="text-2xl sm:text-4xl font-bold text-slate-900 mt-2 tracking-tight">
              Everything inside the workspace
            </h2>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-5 sm:gap-6">
            {MODULES.map((mod, i) => {
              const Icon = mod.icon;
              return (
                <div
                  key={mod.title}
                  style={{ transitionDelay: `${i * 80}ms` }}
                  className={`rounded-3xl bg-white border border-slate-200 p-6 sm:p-7 shadow-[0_6px_28px_-8px_rgba(15,23,42,0.08)] hover:shadow-[0_14px_36px_-8px_rgba(15,23,42,0.12)] hover:border-rose-300 hover:-translate-y-1 transition-all duration-500 ${
                    modulesVisible ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-6'
                  }`}
                >
                  <div className="flex items-center justify-between mb-4">
                    <div className="w-11 h-11 rounded-2xl bg-rose-50 border border-rose-100 text-rose-600 flex items-center justify-center">
                      <Icon className="w-5 h-5" />
                    </div>
                    <span className="text-[11px] font-mono font-semibold px-2.5 py-1 rounded-full bg-slate-100 text-slate-700 border border-slate-200">
                      {mod.badge}
                    </span>
                  </div>
                  <h3 className="text-lg font-bold text-slate-900 mb-3">{mod.title}</h3>
                  <ul className="space-y-2">
                    {mod.points.map((pt) => (
                      <li key={pt} className="flex items-start gap-2.5 text-xs sm:text-sm text-slate-600">
                        <span className="w-1.5 h-1.5 rounded-full bg-rose-500 mt-1.5 flex-shrink-0" />
                        <span>{pt}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* ── Footer ── */}
      <footer className="border-t border-slate-200 bg-white py-6 px-4 sm:px-8">
        <div className="max-w-6xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-slate-500">
          <span className="font-semibold text-slate-700">Placement-Prep AI · v2.0</span>
          <button
            onClick={onEnter}
            className="inline-flex items-center gap-1.5 font-semibold text-rose-600 hover:text-rose-700 transition-colors"
          >
            Open Workspace <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>
      </footer>

      {authOpen && (
        <AuthModal
          isOpen={authOpen}
          onClose={() => setAuthOpen(false)}
          user={null}
          onLoginSuccess={handleLogin}
          onLogout={() => setAuthOpen(false)}
        />
      )}
    </div>
  );
}
