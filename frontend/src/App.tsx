import React, { useState, useEffect, useRef, useCallback } from 'react';
import { 
  Send, 
  Trash2, 
  Bot, 
  User, 
  Sparkles, 
  RefreshCw, 
  AlertCircle, 
  Check, 
  Copy,
  Terminal,
  MessageSquare,
  ChevronRight,
  HelpCircle,
  Plus,
  FileText,
  X,
  Menu,
  Zap,
  HelpCircle as QuizIcon,
  LogIn,
  Clock,
  ChevronDown,
  Layers,
  Download,
  Shield,
} from 'lucide-react';
import { QuizFlashcardDeck, type QuizItem } from './components/QuizFlashcardDeck';
import { PipelineVisualizer } from './components/PipelineVisualizer';
import { QuoteTooltip } from './components/QuoteTooltip';
import { ConfirmDialog } from './components/ConfirmDialog';
import { HelpModal } from './components/HelpModal';
import { AuthModal } from './components/AuthModal';
import { LandingPage } from './components/LandingPage';
import { useAuth } from './hooks/useAuth';
import { DashboardPages, type DashboardSection } from './components/DashboardPages';

interface Message {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  timestamp: string;
  sources?: string[];
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  pipelineStages?: any[];
  isStreaming?: boolean;
}

const PRESET_TOPICS = [
  { title: "Technical Concepts", prompt: "Explain the key differences between Process and Thread in Operating Systems with examples." },
  { title: "System Design", prompt: "How do you design a scalable URL shortener like TinyURL? Outline the key tradeoffs." },
  { title: "DSA Strategy", prompt: "What are the common patterns used to solve Two Pointer and Sliding Window problems?" },
  { title: "Behavioral & HR", prompt: "How should I structure my answer to 'Tell me about a challenging project you built' using the STAR method?" }
];

type Theme = 'rose' | 'mint' | 'sky' | 'slate';

const BASE_URL = import.meta.env.VITE_API_URL || 'https://placementpreprag.onrender.com';
const ANONYMOUS_HISTORY_KEY = 'placement_prep_chat_history:anonymous';
const welcomeMessage = (): Message => ({
  id: 'welcome',
  role: 'assistant',
  content: 'Hello! I am your AI Placement Prep Assistant.\n\nAsk me any concept in Data Structures, Algorithms, Operating Systems, DBMS, System Design, or upload a placement study document to practice questions and generate quizzes.',
  timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
});

const ENTERED_KEY = 'placement_prep_entered';

function App() {
  const auth = useAuth();

  // Handle GitHub OAuth popup callback — detect ?github_oauth=status=... and notify opener
  React.useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const githubOAuth = params.get('github_oauth');
    if (githubOAuth && window.opener) {
      const status = new URLSearchParams(githubOAuth).get('status') ?? githubOAuth;
      window.opener.postMessage(
        { type: 'github-oauth-complete', status: status === 'connected' ? 'success' : status },
        window.location.origin
      );
      window.close();
      return;
    }
  }, []);

  const [entered, setEntered] = React.useState(() => {
    return !!auth.user || localStorage.getItem(ENTERED_KEY) === 'true';
  });

  function handleEnter() {
    localStorage.setItem(ENTERED_KEY, 'true');
    setEntered(true);
  }

  function handleLogin(user: Parameters<typeof auth.login>[0]) {
    auth.login(user);
    setEntered(true);
  }

  if (!entered) {
    return <LandingPage onEnter={handleEnter} onLogin={handleLogin} />;
  }

  const workspaceKey = auth.user ? `${auth.user.sub}:${auth.user.token}` : 'anonymous';
  return <PlacementWorkspace key={workspaceKey} {...auth} onBackToLanding={() => {
    localStorage.removeItem(ENTERED_KEY);
    setEntered(false);
  }} />;
}

function loadStoredMessages(accountKey: string): Message[] {
  const storageKey = accountKey === 'anonymous'
    ? ANONYMOUS_HISTORY_KEY
    : `placement_prep_chat_history:${accountKey}`;
  try {
    const stored = localStorage.getItem(storageKey);
    const parsed = stored ? JSON.parse(stored) as Message[] : null;
    return parsed?.length ? parsed : [welcomeMessage()];
  } catch (err) {
    console.warn('Could not load local chat history', err);
    return [welcomeMessage()];
  }
}

function PlacementWorkspace({ user, login, logout, onBackToLanding }: ReturnType<typeof useAuth> & { onBackToLanding: () => void }) {
  const accountKey = user?.sub ?? 'anonymous';
  const [historyReadyFor, setHistoryReadyFor] = useState<string | null>(user ? null : 'anonymous');
  const [messages, setMessages] = useState<Message[]>(() => loadStoredMessages(accountKey));

  const [input, setInput] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [theme, setTheme] = useState<Theme>(() => (localStorage.getItem('placement_prep_app_theme') as Theme) || 'rose');
  const [cloudSyncEnabled, setCloudSyncEnabled] = useState<boolean>(() => {
    return localStorage.getItem('placement_prep_cloud_sync') === 'true';
  });
  const [uploadedFile, setUploadedFile] = useState<{ sessionId: string; sessionToken: string; filename: string } | null>(null);
  const [isUploading, setIsUploading] = useState(false);
  const [pendingPrompt, setPendingPrompt] = useState<string | null>(null);
  const [quizItems, setQuizItems] = useState<QuizItem[] | null>(null);
  const [quizLoading, setQuizLoading] = useState(false);
  const [quizError, setQuizError] = useState<string | null>(null);
  const [activeSection, setActiveSection] = useState<DashboardSection | 'assistant'>('overview');

  // UI Panels
  const [isSidebarOpen, setIsSidebarOpen] = useState(() =>
    typeof window !== 'undefined' ? window.innerWidth >= 768 : true
  );
  const [showQuizDeck, setShowQuizDeck] = useState(false);
  const [showConfirmDialog, setShowConfirmDialog] = useState(false);
  const [showHelpModal, setShowHelpModal] = useState(false);
  const [showAuthModal, setShowAuthModal] = useState(false);
  const [sidebarHistoryExpanded, setSidebarHistoryExpanded] = useState(true);

  // Streaming state
  const streamAbortRef = useRef<AbortController | null>(null);

  const messagesEndRef = useRef<HTMLDivElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const mainChatRef = useRef<HTMLDivElement>(null);

  // Update body class for themes
  useEffect(() => {
    document.body.className = `theme-${theme}`;
    localStorage.setItem('placement_prep_app_theme', theme);
  }, [theme]);

  const toggleCloudSync = () => {
    setCloudSyncEnabled(prev => {
      const nextVal = !prev;
      localStorage.setItem('placement_prep_cloud_sync', String(nextVal));
      if (nextVal && user && messages.length > 0) {
        const toSave = messages.map(m => ({ ...m, isStreaming: false }));
        fetch(`${BASE_URL}/history/sync`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${user.token}` },
          body: JSON.stringify({ messages: toSave })
        }).catch(err => console.error("Failed to sync history", err));
      }
      return nextVal;
    });
  };

  const exportChatMarkdown = () => {
    const exportable = messages.filter(m => m.id !== 'welcome');
    if (exportable.length === 0) return;
    const content = exportable.map(m => `### ${m.role === 'user' ? '👤 You' : '🤖 Placement-Prep'} (${m.timestamp})\n\n${m.content}\n\n${m.sources?.length ? `*Sources: ${m.sources.join(', ')}*\n\n` : ''}`).join('---\n\n');
    const blob = new Blob([`# Placement-Prep - Chat History\n*Exported on ${new Date().toLocaleString()}*\n\n---\n\n${content}`], { type: 'text/markdown' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `placement-prep-chat-${new Date().toISOString().slice(0, 10)}.md`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  // Load each account's own cache and server history before enabling sync.
  useEffect(() => {
    let active = true;
    if (!user) {
      return;
    }

    fetch(`${BASE_URL}/history/me`, { headers: { Authorization: `Bearer ${user.token}` } })
      .then(async res => {
        if (!res.ok) throw new Error(`History load failed (${res.status})`);
        return res.json();
      })
      .then(data => {
        if (active) setMessages(data.messages?.length ? data.messages : [welcomeMessage()]);
      })
      .catch(err => console.error('Failed to fetch account history', err))
      .finally(() => {
        if (active) {
          setHistoryReadyFor(user.sub);
        }
      });
    return () => { active = false; };
  }, [user]);

  // Save chat history on change (Local-First; syncs to MongoDB ONLY with user consent)
  useEffect(() => {
    if (historyReadyFor !== accountKey) return;
    const historyKey = user ? `placement_prep_chat_history:${user.sub}` : ANONYMOUS_HISTORY_KEY;
    if (messages.length > 0) {
      // Don't persist streaming placeholders
      const toSave = messages.map(m => ({ ...m, isStreaming: false }));
      localStorage.setItem(historyKey, JSON.stringify(toSave));
      
      if (user && cloudSyncEnabled) {
        fetch(`${BASE_URL}/history/sync`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${user.token}` },
          body: JSON.stringify({ messages: toSave })
        }).catch(err => console.error("Failed to sync history", err));
      }
    } else {
      localStorage.removeItem(historyKey);
    }
    scrollToBottom();
  }, [messages, user, accountKey, historyReadyFor, cloudSyncEnabled]);

  // Ctrl+K to focus input
  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key === 'k') {
        e.preventDefault();
        textareaRef.current?.focus();
      }
    };
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, []);

  // ── Clear History (with custom dialog) ───────────────────────────────────────
  const clearHistory = async () => {
    setMessages([
      {
        id: 'welcome',
        role: 'assistant',
        content: "MEMORY WIPED. SYSTEM READY.",
        timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
      }
    ]);
    setError(null);
    setShowQuizDeck(false);
    setQuizItems(null);
    setQuizError(null);
    setShowConfirmDialog(false);

    try {
      if (user) {
        await fetch(`${BASE_URL}/clear`, { method: 'POST', headers: { Authorization: `Bearer ${user.token}` } });
      }
    } catch (err) {
      console.warn('Backend history clear failed', err);
    }
  };

  const handleCopyCode = (code: string, blockId: string) => {
    navigator.clipboard.writeText(code);
    setCopiedId(blockId);
    setTimeout(() => setCopiedId(null), 2000);
  };

  const formatTimestamp = () =>
    new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });

  // ── PDF Upload ────────────────────────────────────────────────────────────────
  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (!file.name.toLowerCase().endsWith('.pdf')) {
      setError("Only PDF files are supported.");
      return;
    }

    setIsUploading(true);
    setError(null);
    setQuizItems(null);
    setQuizError(null);
    setShowQuizDeck(false);

    const formData = new FormData();
    formData.append('file', file);

    try {
      const response = await fetch(`${BASE_URL}/upload`, {
        method: 'POST',
        headers: user ? { Authorization: `Bearer ${user.token}` } : undefined,
        body: formData,
      });

      if (!response.ok) throw new Error(`Upload failed: ${response.statusText}`);

      const data = await response.json();
      if (data.error) throw new Error(data.error);

      if (!data.session_token) throw new Error('The server did not return a document access token. Please retry the upload.');
      const newUploaded = { sessionId: data.session_id, sessionToken: data.session_token, filename: data.filename };
      setUploadedFile(newUploaded);
      setQuizItems(null);
      setQuizError(null);
      setShowQuizDeck(false);

      if (pendingPrompt) {
        const textToDispatch = pendingPrompt;
        setPendingPrompt(null);
        setTimeout(() => handleSendMessage(textToDispatch, newUploaded), 150);
      }
    } catch (err: any) { // eslint-disable-line @typescript-eslint/no-explicit-any
      console.error(err);
      setError(err.message || "Failed to upload file.");
      setPendingPrompt(null);
    } finally {
      setIsUploading(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const handleRemoveFile = async () => {
    if (!uploadedFile) return;
    const sid = uploadedFile.sessionId;
    setUploadedFile(null);
    setShowQuizDeck(false);
    setQuizItems(null);
    setQuizError(null);
    try {
      await fetch(`${BASE_URL}/document/${sid}`, {
        method: 'DELETE',
        headers: {
          ...(user ? { Authorization: `Bearer ${user.token}` } : {}),
          'X-Document-Token': uploadedFile.sessionToken,
        },
      });
    } catch (err) {
      console.error("Failed to delete document session from server", err);
    }
  };

  // ── SSE Streaming Send ────────────────────────────────────────────────────────
  const handleSendMessage = useCallback(async (textToSend: string, fileOverride?: { sessionId: string; sessionToken: string; filename: string }) => {
    const trimmed = textToSend.trim();
    if (!trimmed) return;

    if (isUploading && !fileOverride) {
      setPendingPrompt(trimmed);
      setInput('');
      return;
    }

    const activeFile = fileOverride || uploadedFile;

    setError(null);
    const userMsgId = Date.now().toString();
    const userMessage: Message = {
      id: userMsgId,
      role: 'user',
      content: trimmed,
      timestamp: formatTimestamp(),
    };

    setMessages(prev => [...prev, userMessage]);
    setInput('');
    setIsLoading(true);

    if (textareaRef.current) textareaRef.current.style.height = 'auto';

    // Create a placeholder assistant message for streaming
    const assistantMsgId = (Date.now() + 1).toString();
    const placeholder: Message = {
      id: assistantMsgId,
      role: 'assistant',
      content: '',
      timestamp: formatTimestamp(),
      sources: [],
      pipelineStages: [],
      isStreaming: true,
    };
    setMessages(prev => [...prev, placeholder]);

    // Abort any existing stream
    if (streamAbortRef.current) streamAbortRef.current.abort();
    const abortCtrl = new AbortController();
    streamAbortRef.current = abortCtrl;

    const streamUrl = activeFile ? `${BASE_URL}/document/query/stream` : `${BASE_URL}/query/stream`;
    const body = activeFile
      ? { session_id: activeFile.sessionId, query: trimmed, top_k: 5 }
      : { query: trimmed, top_k: 5 };

    try {
      const response = await fetch(streamUrl, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(user ? { Authorization: `Bearer ${user.token}` } : {}),
          ...(activeFile ? { 'X-Document-Token': activeFile.sessionToken } : {}),
        },
        body: JSON.stringify(body),
        signal: abortCtrl.signal,
      });

      if (!response.ok) throw new Error(`HTTP error! status: ${response.status}`);
      if (!response.body) throw new Error('ReadableStream not supported');

      const reader = response.body.getReader();
      const decoder = new TextDecoder();
      let buffer = '';
      let accumulatedContent = '';
      let sources: string[] = [];
      let pipelineStages: any[] = []; // eslint-disable-line @typescript-eslint/no-explicit-any
      let streamDone = false;

      const handleEvent = (frame: string) => {
        let eventType = 'token';
        const dataLines: string[] = [];
        for (const line of frame.split('\n')) {
          if (line.startsWith('event:')) eventType = line.slice(6).trim();
          else if (line.startsWith('data:')) dataLines.push(line.slice(5).replace(/^ /, ''));
        }
        const data = dataLines.join('\n');
        if (eventType === 'metadata') {
          try {
            const meta = JSON.parse(data);
            sources = meta.sources ?? sources;
            pipelineStages = meta.pipeline_stages ?? pipelineStages;
            setMessages(prev => prev.map(m => m.id === assistantMsgId ? { ...m, sources, pipelineStages } : m));
          } catch { /* Ignore malformed metadata frames. */ }
        } else if (eventType === 'token') {
          let token = data;
          try { token = JSON.parse(data) as string; } catch { /* Compatibility with older servers. */ }
          accumulatedContent += token;
          const captured = accumulatedContent;
          setMessages(prev => prev.map(m => m.id === assistantMsgId ? { ...m, content: captured, isStreaming: true } : m));
        } else if (eventType === 'error') {
          setError('The assistant could not complete this response. Please try again.');
        } else if (eventType === 'done') {
          streamDone = true;
        }
      };

      while (!streamDone) {
        const { done, value } = await reader.read();
        if (done) break;

        buffer += decoder.decode(value, { stream: true }).replace(/\r\n/g, '\n');
        let boundary = buffer.indexOf('\n\n');
        while (boundary >= 0) {
          handleEvent(buffer.slice(0, boundary));
          buffer = buffer.slice(boundary + 2);
          boundary = buffer.indexOf('\n\n');
        }
      }

      // Finalize message
      setMessages(prev => prev.map(m =>
        m.id === assistantMsgId
          ? { ...m, content: accumulatedContent || "I couldn't fetch a valid answer. Please try again.", isStreaming: false }
          : m
      ));

    } catch (err: any) { // eslint-disable-line @typescript-eslint/no-explicit-any
      if (err.name === 'AbortError') return;

      console.error('Streaming failed, falling back to standard endpoint:', err);

      // Fallback to non-streaming
      try {
        const url = activeFile ? `${BASE_URL}/document/query` : `${BASE_URL}/query`;
        const fbBody = activeFile
          ? { session_id: activeFile.sessionId, query: trimmed, top_k: 5 }
          : { query: trimmed, top_k: 5 };

        const fbRes = await fetch(url, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            ...(user ? { Authorization: `Bearer ${user.token}` } : {}),
            ...(activeFile ? { 'X-Document-Token': activeFile.sessionToken } : {}),
          },
          body: JSON.stringify(fbBody),
        });
        const data = await fbRes.json();
        setMessages(prev => prev.map(m =>
          m.id === assistantMsgId
            ? {
                ...m,
                content: data.answer || "I couldn't fetch a valid answer.",
                sources: data.sources || [],
                pipelineStages: data.pipeline_stages,
                isStreaming: false,
              }
            : m
        ));
      } catch {
        setError("Unable to connect to the backend server.");
        setMessages(prev => prev.map(m =>
          m.id === assistantMsgId
            ? { ...m, content: "⚠️ **Connection Error**. Unable to retrieve response from backend server.", isStreaming: false }
            : m
        ));
      }
    } finally {
      setIsLoading(false);
      streamAbortRef.current = null;
    }
  }, [isUploading, uploadedFile, user]);

  // ── Quiz ──────────────────────────────────────────────────────────────────────
  const fetchQuizItems = async (sessionId: string) => {
    setQuizLoading(true);
    setQuizError(null);
    try {
      const response = await fetch(`${BASE_URL}/document/generate-quiz`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(user ? { Authorization: `Bearer ${user.token}` } : {}),
          ...(uploadedFile ? { 'X-Document-Token': uploadedFile.sessionToken } : {}),
        },
        body: JSON.stringify({ session_id: sessionId, count: 4 }),
      });
      if (!response.ok) throw new Error(`Quiz generation failed: ${response.statusText}`);
      const data = await response.json();
      if (!Array.isArray(data.quiz_items) || data.quiz_items.length === 0)
        throw new Error('No quiz items were generated.');
      setQuizItems(data.quiz_items);
    } catch (err: any) { // eslint-disable-line @typescript-eslint/no-explicit-any
      setQuizItems([]);
      setQuizError(err?.message || 'Failed to generate quiz items.');
    } finally {
      setQuizLoading(false);
    }
  };

  const handleToggleQuizDeck = async () => {
    if (!uploadedFile) return;
    const nextShow = !showQuizDeck;
    setShowQuizDeck(nextShow);
    if (nextShow && !quizItems) await fetchQuizItems(uploadedFile.sessionId);
  };

  const handleQuoteText = (selectedText: string) => {
    const formatted = `> "${selectedText}"`;
    setInput(prev => prev ? `${prev}\n\n${formatted}` : formatted);
    if (textareaRef.current) {
      textareaRef.current.focus();
      textareaRef.current.style.height = 'auto';
      textareaRef.current.style.height = `${Math.min(textareaRef.current.scrollHeight, 180)}px`;
    }
  };

  const onSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    handleSendMessage(input);
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSendMessage(input);
    }
  };

  const handleTextareaChange = (e: React.ChangeEvent<HTMLTextAreaElement>) => {
    setInput(e.target.value);
    if (textareaRef.current) {
      textareaRef.current.style.height = 'auto';
      textareaRef.current.style.height = `${Math.min(textareaRef.current.scrollHeight, 180)}px`;
    }
  };

  // ── Chat history entries (user messages only, for sidebar) ────────────────────
  const chatHistoryEntries = messages.filter(m => m.role === 'user').slice(-8).reverse();

  // ── Render message content ────────────────────────────────────────────────────
  const renderMessageContent = (content: string, msgId: string) => {
    const parts = content.split(/(```[\s\S]*?```)/g);
    return parts.map((part, index) => {
      if (part.startsWith('```') && part.endsWith('```')) {
        const match = part.match(/```(\w*)\n([\s\S]*?)```/);
        const language = match ? match[1] : 'code';
        const code = match ? match[2] : part.slice(3, -3);
        const blockId = `${msgId}-code-${index}`;
        return (
          <div key={index} className="my-3 rounded-xl overflow-hidden border border-themeBorder bg-[#050912] font-mono text-xs md:text-sm shadow-inner">
            <div className="flex justify-between items-center px-4 py-2 bg-themeSidebar border-b border-themeBorder text-themeTextSecondary select-none">
              <span className="flex items-center gap-1.5 font-semibold lowercase">
                <Terminal className="w-3.5 h-3.5 text-themeAccent" />
                {language}
              </span>
              <button
                onClick={() => handleCopyCode(code.trim(), blockId)}
                className="flex items-center gap-1 hover:text-themeTextPrimary transition-colors text-[10px] uppercase font-bold tracking-wider"
              >
                {copiedId === blockId ? (
                  <><Check className="w-3 h-3 text-emerald-500" /><span className="text-emerald-500">Copied</span></>
                ) : (
                  <><Copy className="w-3 h-3" /><span>Copy</span></>
                )}
              </button>
            </div>
            <pre className="p-4 overflow-x-auto text-slate-300 whitespace-pre-wrap break-all md:break-normal">
              <code>{code.trim()}</code>
            </pre>
          </div>
        );
      }

      const inlineParts = part.split(/(`[^`\n]+`)/g);
      return (
        <span key={index}>
          {inlineParts.map((inlinePart, subIndex) => {
            if (inlinePart.startsWith('`') && inlinePart.endsWith('`')) {
              return (
                <code key={subIndex} className="px-1.5 py-0.5 rounded bg-themeBg border border-themeBorder text-themeAccent font-mono text-xs md:text-sm font-semibold">
                  {inlinePart.slice(1, -1)}
                </code>
              );
            }
            const boldParts = inlinePart.split(/(\*\*[^*]+\*\*)/g);
            return boldParts.map((boldPart, boldIndex) => {
              if (boldPart.startsWith('**') && boldPart.endsWith('**')) {
                return <strong key={boldIndex} className="font-bold text-themeTextPrimary">{boldPart.slice(2, -2)}</strong>;
              }
              return boldPart.split('\n').map((line, lineIndex) => (
                <React.Fragment key={lineIndex}>
                  {lineIndex > 0 && <br />}
                  {line}
                </React.Fragment>
              ));
            });
          })}
        </span>
      );
    });
  };

  if (activeSection !== 'assistant') {
    return <DashboardPages
      section={activeSection}
      onSectionChange={setActiveSection}
      onOpenAssistant={(prompt?: string) => {
        setActiveSection('assistant');
        if (prompt) setInput(prompt);
      }}
      onBackToLanding={onBackToLanding}
      user={user}
      login={login}
      logout={logout}
      showLogin={showAuthModal}
      setShowLogin={setShowAuthModal}
      theme={theme}
      setTheme={setTheme}
    />;
  }

  return (
    <div className="flex h-[100dvh] w-screen bg-themeBg text-themeTextPrimary overflow-hidden font-sans p-0 md:p-4 lg:p-6 md:gap-4 relative">

      {/* Modals */}
      <QuoteTooltip containerRef={mainChatRef} onQuote={handleQuoteText} />

      <ConfirmDialog
        isOpen={showConfirmDialog}
        title="Purge Chat History?"
        message="This will permanently delete your entire conversation history and reset the AI memory. This action cannot be undone."
        confirmLabel="Yes, Purge"
        cancelLabel="Cancel"
        onConfirm={clearHistory}
        onCancel={() => setShowConfirmDialog(false)}
      />

      <HelpModal isOpen={showHelpModal} onClose={() => setShowHelpModal(false)} />

      <AuthModal
        isOpen={showAuthModal}
        onClose={() => setShowAuthModal(false)}
        user={user}
        onLoginSuccess={login}
        onLogout={() => {
          logout();
          clearHistory();
        }}
      />

      {/* Mobile Sidebar Backdrop */}
      {isSidebarOpen && (
        <div
          className="fixed inset-0 bg-slate-900/40 backdrop-blur-[2px] z-30 md:hidden animate-in fade-in duration-200"
          onClick={() => setIsSidebarOpen(false)}
        />
      )}

      {/* ── SIDEBAR ─────────────────────────────────────────────────────────── */}
      <aside
        className={`${
          isSidebarOpen
            ? 'fixed inset-y-2 left-2 z-40 w-[85vw] max-w-[300px] flex md:static md:w-72 lg:w-80'
            : 'hidden'
        } flex-col flex-shrink-0 bg-themeSidebar border border-themeBorder shadow-[0_12px_40px_-8px_rgba(15,23,42,0.16)] md:shadow-[0_8px_30px_-8px_rgba(15,23,42,0.08)] rounded-3xl md:rounded-[2rem] p-4 sm:p-5 justify-between transition-all duration-300`}
      >
        {/* Upper Sidebar */}
        <div className="space-y-5 overflow-y-auto pr-1 flex-1">

          {/* Logo Brand */}
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-gradient-to-tr from-themeAccent to-indigo-500 flex items-center justify-center shadow-lg shadow-themeAccent/20">
                <Sparkles className="w-5 h-5 text-white" />
              </div>
              <div>
                <div className="flex items-center gap-1.5">
                  <span className="text-base font-extrabold tracking-tight">PrepAI Dashboard</span>
                  <span className="flex h-1.5 w-1.5 rounded-full bg-emerald-500"></span>
                </div>
                <p className="text-[10px] text-themeTextSecondary tracking-wider uppercase font-semibold leading-none">RAG Placement Hub</p>
              </div>
            </div>
            <button
              onClick={() => setIsSidebarOpen(false)}
              className="p-1.5 rounded-full text-themeTextSecondary hover:text-themeTextPrimary hover:bg-themeCard transition-colors md:hidden"
              title="Close sidebar"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {/* Quick RAG Info Card */}
          <div className="p-3.5 rounded-2xl bg-themeCard border border-themeBorder shadow-2xs space-y-1.5">
            <span className="text-[10px] uppercase font-bold tracking-widest text-themeAccent flex items-center gap-1">
              <Layers className="w-3 h-3" /> Dual Retrieval Engine
            </span>
            <p className="text-xs text-themeTextSecondary leading-relaxed m-0">
              Pinecone Dense + BM25 Sparse fused via Reciprocal Rank Fusion (k=60).
            </p>
          </div>

          {/* Active Document Session */}
          {uploadedFile && (
            <div className="space-y-2">
              <span className="text-[10px] uppercase font-bold tracking-widest text-themeTextSecondary flex items-center gap-1.5">
                <FileText className="w-3 h-3 text-themeAccent" /> Active Document
              </span>
              <div className="p-3 rounded-xl bg-themeAccent/10 border border-themeAccent/25 space-y-2">
                <div className="flex items-center gap-2">
                  <FileText className="w-4 h-4 text-themeAccent flex-shrink-0" />
                  <span className="text-xs font-medium text-themeTextPrimary truncate">{uploadedFile.filename}</span>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    onClick={handleToggleQuizDeck}
                    className="flex-1 text-[10px] font-bold text-themeAccent hover:underline text-left"
                  >
                    {showQuizDeck ? "Hide Quiz" : "⚡ Practice Quiz"}
                  </button>
                  <button
                    onClick={handleRemoveFile}
                    className="p-1 rounded hover:text-rose-400 hover:bg-rose-500/10 text-themeTextSecondary transition-colors"
                    title="Remove document"
                  >
                    <X className="w-3 h-3" />
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* Chat History */}
          <div className="space-y-2">
            <button
              onClick={() => setSidebarHistoryExpanded(p => !p)}
              className="w-full flex items-center justify-between text-[10px] uppercase font-bold tracking-widest text-themeTextSecondary"
            >
              <span className="flex items-center gap-1.5">
                <Clock className="w-3 h-3 text-themeAccent" /> Recent Queries
              </span>
              <ChevronDown className={`w-3.5 h-3.5 transition-transform ${sidebarHistoryExpanded ? 'rotate-180' : ''}`} />
            </button>

            {sidebarHistoryExpanded && (
              <div className="space-y-1">
                {chatHistoryEntries.length === 0 ? (
                  <p className="text-[10px] text-themeTextSecondary/60 px-2 italic">No queries yet</p>
                ) : (
                  chatHistoryEntries.map((m) => (
                    <div
                      key={m.id}
                      className="flex items-start gap-2 px-3 py-2 rounded-lg bg-themeCard/40 border border-themeBorder/30 group cursor-default"
                      title={m.content}
                    >
                      <MessageSquare className="w-3 h-3 text-themeAccent flex-shrink-0 mt-0.5" />
                      <div className="min-w-0">
                        <p className="text-[11px] text-themeTextSecondary group-hover:text-themeTextPrimary transition-colors truncate leading-snug">
                          {m.content}
                        </p>
                        <span className="text-[9px] text-themeTextSecondary/50">{m.timestamp}</span>
                      </div>
                    </div>
                  ))
                )}
              </div>
            )}
          </div>
        </div>

        {/* Lower Sidebar */}
        <div className="space-y-4 pt-4 border-t border-themeBorder/50 flex-shrink-0">

          {/* Privacy & Storage Indicator */}
          <div className="p-3 rounded-2xl bg-themeCard border border-themeBorder shadow-2xs space-y-1.5 text-xs">
            <div className="flex items-center justify-between gap-2">
              <span className="font-semibold text-themeTextPrimary flex items-center gap-1.5 text-[11px]">
                <Shield className="w-3.5 h-3.5 text-themeAccent" /> Storage Mode
              </span>
              <button
                type="button"
                onClick={toggleCloudSync}
                className={`text-[10px] font-bold px-2 py-0.5 rounded-full border transition-all ${
                  cloudSyncEnabled
                    ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-700'
                    : 'bg-themeBg border-themeBorder text-themeTextSecondary hover:text-themeTextPrimary'
                }`}
              >
                {cloudSyncEnabled ? 'Cloud Synced' : 'Local Only'}
              </button>
            </div>
            <p className="text-[10px] text-themeTextSecondary leading-tight m-0">
              {cloudSyncEnabled 
                ? 'Chat history is synced to your Google account.' 
                : 'Stored privately in your browser. Click badge to sync.'}
            </p>
          </div>

          {/* Help & Documentation — now functional */}
          <button
            onClick={() => setShowHelpModal(true)}
            className="w-full flex items-center justify-between text-xs text-themeTextSecondary hover:text-themeTextPrimary transition-all cursor-pointer p-0 bg-transparent border-0 group"
          >
            <span className="flex items-center gap-2">
              <HelpCircle className="w-4 h-4 text-themeAccent" />
              Help &amp; Documentation
            </span>
            <ChevronRight className="w-4 h-4 group-hover:translate-x-0.5 transition-transform" />
          </button>
        </div>
      </aside>

      {/* ── MAIN CHAT AREA ───────────────────────────────────────────────────── */}
      <div className="flex-1 flex flex-col min-w-0 bg-themeCard md:border md:border-themeBorder md:shadow-[0_8px_30px_-8px_rgba(15,23,42,0.08)] rounded-none md:rounded-[2rem] overflow-hidden relative">

        {/* Header */}
        <header className="flex-shrink-0 bg-themeCard/95 border-b border-themeBorder backdrop-blur-md px-3 sm:px-6 py-2.5 sm:py-3.5 flex items-center justify-between gap-2 z-10">
          <div className="flex items-center gap-2 sm:gap-3 min-w-0">
            <button
              onClick={() => setIsSidebarOpen(!isSidebarOpen)}
              className="p-2 rounded-xl glass-button text-themeTextSecondary hover:text-themeTextPrimary flex-shrink-0"
              title="Toggle sidebar"
            >
              <Menu className="w-4 h-4 sm:w-5 sm:h-5" />
            </button>
            <div className="min-w-0">
              <div className="flex items-center gap-1.5 sm:gap-2">
                <h1
                  className="text-sm sm:text-base font-bold text-themeTextPrimary m-0 leading-tight cursor-pointer hover:text-themeAccent transition-colors truncate"
                  onClick={onBackToLanding}
                  title="Back to home"
                >Placement-Prep</h1>
                <span className="flex h-2 w-2 relative flex-shrink-0">
                  <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
                  <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-500"></span>
                </span>
              </div>
              <p className="hidden sm:block text-[10px] text-themeTextSecondary m-0 leading-none">Smart Placement Assistant</p>
            </div>
          </div>

          <div className="flex items-center gap-1.5 sm:gap-2 flex-shrink-0 justify-end">
            {/* Theme Picker Up Top */}
            <div className="flex items-center gap-0.5 sm:gap-1 bg-themeBg border border-themeBorder rounded-full p-0.5 sm:p-1 shadow-xs">
              {([
                { id: 'rose' as const, label: 'Rose', icon: '🌸' },
                { id: 'mint' as const, label: 'Mint', icon: '🌿' },
                { id: 'sky' as const, label: 'Sky', icon: '🌊' },
              ]).map(t => (
                <button
                  key={t.id}
                  onClick={() => setTheme(t.id)}
                  className={`flex items-center gap-1 px-1.5 sm:px-2.5 py-1 rounded-full text-xs font-semibold transition-all ${
                    theme === t.id
                      ? 'bg-themeAccent text-white shadow-xs'
                      : 'text-themeTextSecondary hover:text-themeTextPrimary hover:bg-themeCard'
                  }`}
                  title={`Switch to ${t.label} theme`}
                >
                  <span className="text-xs">{t.icon}</span>
                  <span className="hidden lg:inline text-[11px]">{t.label}</span>
                </button>
              ))}
            </div>

            {/* Cloud Sync / Privacy Badge (desktop; also in sidebar on mobile) */}
            <button
              onClick={toggleCloudSync}
              className={`hidden md:flex items-center gap-1.5 px-3 py-1.5 rounded-full border text-xs font-semibold transition-all shadow-xs ${
                cloudSyncEnabled
                  ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-700'
                  : 'bg-themeBg border-themeBorder text-themeTextSecondary hover:text-themeTextPrimary'
              }`}
              title={cloudSyncEnabled ? 'Cloud Sync Enabled: Chat history synced to your Google account' : 'Local Only: Conversations stored strictly in your browser (click to enable cloud sync)'}
            >
              <span className={`w-2 h-2 rounded-full ${cloudSyncEnabled ? 'bg-emerald-500 animate-pulse' : 'bg-slate-400'}`} />
              <span className="text-[11px]">{cloudSyncEnabled ? 'Cloud Sync' : 'Local Only'}</span>
            </button>

            {/* Export Chat Button */}
            <button
              onClick={exportChatMarkdown}
              className="hidden sm:flex items-center gap-1.5 px-3 py-1.5 rounded-full border border-themeBorder text-themeTextSecondary hover:text-themeTextPrimary hover:border-themeAccent/50 bg-themeBg transition-all text-xs font-semibold shadow-xs"
              title="Export chat history as Markdown file"
            >
              <Download className="w-3.5 h-3.5" />
              <span className="hidden lg:inline text-[11px]">Export</span>
            </button>

            {/* Dashboard Navigation */}
            <button 
              onClick={() => setActiveSection('overview')} 
              className="rounded-full bg-themeAccent/10 border border-themeAccent/25 px-2.5 sm:px-3.5 py-1.5 text-[11px] sm:text-xs font-semibold text-themeAccent transition hover:bg-themeAccent hover:text-white active:scale-95 shadow-xs"
            >
              Dashboard
            </button>

            {/* Quiz Button */}
            {uploadedFile && (
              <button
                onClick={handleToggleQuizDeck}
                className={`flex items-center gap-1 px-2.5 sm:px-3 py-1.5 rounded-full border text-xs font-bold transition-all shadow-xs ${
                  showQuizDeck
                    ? 'bg-themeAccent border-themeAccent text-white'
                    : 'bg-themeAccent/15 border-themeAccent/40 text-themeAccent hover:bg-themeAccent/25'
                }`}
                title="Practice Quiz"
              >
                <QuizIcon className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">⚡ Quiz</span>
              </button>
            )}

            {/* Auth Button */}
            <button
              onClick={() => setShowAuthModal(true)}
              className="flex items-center gap-1.5 px-2 sm:px-3 py-1.5 rounded-full border border-themeBorder text-themeTextSecondary hover:text-themeTextPrimary hover:border-themeAccent/50 bg-themeBg transition-all text-xs font-semibold shadow-xs"
              title={user ? user.name : 'Sign In with Google'}
            >
              {user ? (
                <>
                  {user.picture ? (
                    <img src={user.picture} alt={user.name} className="w-5 h-5 rounded-full" referrerPolicy="no-referrer" />
                  ) : (
                    <div className="w-5 h-5 rounded-full bg-themeAccent/20 flex items-center justify-center">
                      <User className="w-3 h-3 text-themeAccent" />
                    </div>
                  )}
                  <span className="hidden md:inline max-w-[80px] truncate">{user.name.split(' ')[0]}</span>
                </>
              ) : (
                <>
                  <LogIn className="w-3.5 h-3.5" />
                  <span className="hidden sm:inline">Sign In</span>
                </>
              )}
            </button>

            {/* Clear / Purge Button */}
            <button
              onClick={() => setShowConfirmDialog(true)}
              className="flex items-center gap-1.5 p-2 sm:px-3 sm:py-1.5 rounded-full text-themeTextSecondary hover:text-rose-600 hover:bg-rose-50 border border-themeBorder hover:border-rose-300 bg-themeBg transition-all text-xs font-semibold shadow-xs"
              title="Clear all messages"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span className="hidden lg:inline">Clear</span>
            </button>
          </div>
        </header>

        {/* Messages */}
        <main ref={mainChatRef} className="flex-1 overflow-y-auto px-3 sm:px-6 md:px-8 py-4 sm:py-6 w-full bg-gradient-to-b from-themeBg/40 to-themeBg/70">
          <div className="max-w-3xl mx-auto w-full flex flex-col space-y-4 sm:space-y-6">

            {/* Quiz Deck */}
            {uploadedFile && showQuizDeck && (
              <QuizFlashcardDeck
                filename={uploadedFile.filename}
                sessionId={uploadedFile.sessionId}
                items={quizItems}
                isLoading={quizLoading}
                errorMessage={quizError}
                onRetry={() => uploadedFile && fetchQuizItems(uploadedFile.sessionId)}
                onClose={() => setShowQuizDeck(false)}
              />
            )}

            {messages.map((message) => (
              <div
                key={message.id}
                className={`animate-message-in flex items-start gap-2.5 sm:gap-3.5 max-w-[92%] sm:max-w-[84%] ${
                  message.role === 'user' ? 'self-end flex-row-reverse' : 'self-start'
                }`}
              >
                {/* Avatar */}
                <div
                  className={`w-7 h-7 sm:w-9 sm:h-9 rounded-full flex items-center justify-center flex-shrink-0 shadow-xs ${
                    message.role === 'user'
                      ? 'bg-themeAccent text-white'
                      : 'bg-themeCard border border-themeBorder text-themeAccent'
                  }`}
                >
                  {message.role === 'user' ? (
                    user?.picture ? (
                      <img src={user.picture} alt="You" className="w-full h-full rounded-full object-cover" referrerPolicy="no-referrer" />
                    ) : (
                      <User className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
                    )
                  ) : (
                    <Bot className={`w-3.5 h-3.5 sm:w-4 sm:h-4 ${message.isStreaming ? 'animate-pulse' : ''}`} />
                  )}
                </div>

                {/* Message Bubble */}
                <div className={`flex flex-col ${message.role === 'user' ? 'items-end' : 'items-start'} space-y-1 min-w-0 flex-1`}>
                  <div
                    className={`px-3.5 py-2.5 sm:px-5 sm:py-3.5 rounded-2xl sm:rounded-3xl text-[13.5px] sm:text-sm leading-relaxed border transition-all max-w-full overflow-x-auto ${
                      message.role === 'user'
                        ? 'bg-themeAccent text-white border-transparent rounded-tr-xs shadow-sm font-medium'
                        : 'bg-themeCard border-themeBorder text-themeTextPrimary rounded-tl-xs shadow-[0_2px_12px_-3px_rgba(15,23,42,0.06)]'
                    }`}
                  >
                    {message.content
                      ? renderMessageContent(message.content, message.id)
                      : message.isStreaming && (
                          <span className="inline-flex items-center gap-1">
                            <span className="w-1.5 h-1.5 rounded-full bg-themeAccent animate-bounce [animation-delay:-0.3s]" />
                            <span className="w-1.5 h-1.5 rounded-full bg-themeAccent animate-bounce [animation-delay:-0.15s]" />
                            <span className="w-1.5 h-1.5 rounded-full bg-themeAccent animate-bounce" />
                          </span>
                        )
                    }

                    {/* Streaming cursor */}
                    {message.isStreaming && message.content && (
                      <span className="inline-block w-0.5 h-4 bg-themeAccent ml-0.5 animate-pulse align-text-bottom" />
                    )}

                    {/* Sources Badge */}
                    {message.role === 'assistant' && message.sources && message.sources.length > 0 && (
                      <div className="mt-2.5 flex flex-wrap gap-1.5 items-center text-[10px] text-themeTextSecondary border-t border-themeBorder/30 pt-2 select-none">
                        <span className="font-semibold uppercase tracking-wider text-[9px]">Sources:</span>
                        {message.sources.map((s, i) => (
                          <span key={i} className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-themeBg/40 border border-themeBorder/50 font-mono text-[9px] text-themeAccent" title={s}>
                            {s}
                          </span>
                        ))}
                      </div>
                    )}

                    {/* Pipeline Visualizer */}
                    {message.role === 'assistant' && message.id !== 'welcome' && !message.isStreaming && (
                      <PipelineVisualizer stages={message.pipelineStages} />
                    )}
                  </div>
                  <span className="text-[10px] text-themeTextSecondary px-1.5">{message.timestamp}</span>
                </div>
              </div>
            ))}

            {/* Loading indicator (shown before first stream token arrives) */}
            {isLoading && messages[messages.length - 1]?.role !== 'assistant' && (
              <div className="animate-message-in flex items-start gap-2.5 sm:gap-3.5 self-start max-w-[92%] sm:max-w-[85%]">
                <div className="w-7 h-7 sm:w-9 sm:h-9 rounded-full flex items-center justify-center flex-shrink-0 bg-themeCard border border-themeBorder text-themeAccent shadow-xs">
                  <Bot className="w-3.5 h-3.5 sm:w-4 sm:h-4 animate-pulse" />
                </div>
                <div className="px-4 py-3 sm:px-5 sm:py-3.5 rounded-2xl sm:rounded-3xl rounded-tl-xs bg-themeCard border border-themeBorder shadow-sm">
                  <div className="flex items-center space-x-2">
                    <div className="w-2 h-2 bg-themeAccent rounded-full animate-bounce [animation-delay:-0.3s]"></div>
                    <div className="w-2 h-2 bg-themeAccent rounded-full animate-bounce [animation-delay:-0.15s]"></div>
                    <div className="w-2 h-2 bg-themeAccent rounded-full animate-bounce"></div>
                    <span className="text-[11px] text-themeAccent ml-1.5 select-none uppercase tracking-wider font-bold">Searching RAG...</span>
                  </div>
                </div>
              </div>
            )}

            <div ref={messagesEndRef} />
          </div>
        </main>

        {/* Input Footer */}
        <footer className="flex-shrink-0 bg-themeCard border-t border-themeBorder py-3 px-3 sm:py-4 sm:px-6 md:px-8">
          <div className="max-w-3xl mx-auto w-full flex flex-col space-y-2.5 sm:space-y-3.5">

            {/* Suggested Interview Prep Topics — shown only before first query */}
            {messages.length <= 1 && !isLoading && (
              <div className="flex flex-col space-y-2 animate-fade-slide-up">
                <span className="text-[10px] font-bold uppercase tracking-wider text-themeTextSecondary flex items-center gap-1.5">
                  <Sparkles className="w-3.5 h-3.5 text-themeAccent" />
                  Suggested interview prep topics
                </span>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {PRESET_TOPICS.map((topic, idx) => (
                    <button
                      key={idx}
                      onClick={() => {
                        setInput(topic.prompt);
                        textareaRef.current?.focus();
                      }}
                      className="text-left px-3.5 py-2.5 sm:px-4 sm:py-3 rounded-2xl bg-themeBg border border-themeBorder text-themeTextSecondary hover:text-themeTextPrimary hover:bg-themeCard hover:border-themeAccent/50 hover:-translate-y-0.5 transition-all duration-200 text-xs flex items-center justify-between group shadow-2xs"
                    >
                      <div className="flex flex-col truncate pr-2">
                        <span className="font-semibold text-themeTextPrimary text-[11px]">{topic.title}</span>
                        <span className="truncate text-[10px] text-themeTextSecondary">{topic.prompt}</span>
                      </div>
                      <ChevronRight className="w-3.5 h-3.5 text-themeTextSecondary group-hover:text-themeAccent group-hover:translate-x-0.5 transition-all flex-shrink-0" />
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* Error */}
            {error && (
              <div className="flex items-center gap-2.5 px-3.5 py-2 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs">
                <AlertCircle className="w-4 h-4 text-rose-500 flex-shrink-0" />
                <span>{error}</span>
              </div>
            )}

            {/* Input Form */}
            <form onSubmit={onSubmit} className="relative flex items-end gap-2">
              <div className="relative flex-1 bg-themeBg border border-themeBorder focus-within:bg-themeCard focus-within:border-themeAccent focus-within:ring-2 focus-within:ring-themeAccent/15 rounded-2xl sm:rounded-3xl transition-all duration-200 overflow-hidden flex flex-col px-3.5 sm:px-4 py-2 sm:py-2.5">

                {/* Uploaded File Badge */}
                {uploadedFile && (
                  <div className="flex items-center justify-between gap-2 mb-2 bg-themeCard border border-themeBorder rounded-xl px-2.5 py-1.5 text-xs text-themeTextSecondary">
                    <div className="flex items-center gap-2 truncate">
                      <FileText className="w-4 h-4 text-themeAccent flex-shrink-0" />
                      <span className="truncate max-w-[160px] sm:max-w-[220px] font-medium text-themeTextPrimary">{uploadedFile.filename}</span>
                    </div>
                    <div className="flex items-center gap-2 flex-shrink-0">
                      <button type="button" onClick={handleToggleQuizDeck} className="text-[10px] font-bold text-themeAccent hover:underline">
                        {showQuizDeck ? "Hide Quiz" : "⚡ Quiz"}
                      </button>
                      <button type="button" onClick={handleRemoveFile} className="hover:text-rose-600 transition-colors p-0.5 rounded hover:bg-rose-50" title="Remove PDF">
                        <X className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                )}

                {/* Uploading Banner */}
                {isUploading && (
                  <div className="flex items-center gap-2 mb-2 bg-indigo-50 border border-indigo-200 rounded-xl px-2.5 py-1.5 text-xs text-indigo-700">
                    <RefreshCw className="w-4 h-4 animate-spin text-themeAccent" />
                    <span className="animate-pulse font-medium">Embedding PDF chunks into RAM...</span>
                  </div>
                )}

                {/* Queued Prompt Banner */}
                {pendingPrompt && (
                  <div className="flex items-center gap-2 mb-2 bg-amber-50 border border-amber-200 rounded-xl px-2.5 py-1.5 text-xs text-amber-800">
                    <Zap className="w-4 h-4 text-amber-500 flex-shrink-0" />
                    <span className="truncate font-medium">Prompt queued: "{pendingPrompt}"</span>
                  </div>
                )}

                <div className="flex items-end gap-2 w-full">
                  <button
                    type="button"
                    disabled={isUploading || isLoading}
                    onClick={() => fileInputRef.current?.click()}
                    className="flex-shrink-0 w-8 h-8 rounded-full bg-themeCard border border-themeBorder hover:border-themeAccent text-themeTextSecondary hover:text-themeAccent flex items-center justify-center transition-all active:scale-95"
                    title="Upload PDF document"
                  >
                    <Plus className="w-4 h-4" />
                  </button>
                  <input type="file" ref={fileInputRef} onChange={handleFileUpload} accept=".pdf" className="hidden" />
                  <textarea
                    ref={textareaRef}
                    value={input}
                    onChange={handleTextareaChange}
                    onKeyDown={handleKeyDown}
                    placeholder={uploadedFile ? `Ask about ${uploadedFile.filename}...` : "Ask about DSA, OS, DBMS, or company interviews..."}
                    rows={1}
                    disabled={isLoading}
                    className="w-full bg-transparent border-0 ring-0 focus:ring-0 outline-none resize-none text-sm text-themeTextPrimary placeholder-themeTextSecondary/70 py-1.5 max-h-[140px] min-h-[24px] font-normal"
                  />
                </div>
              </div>

              <button
                type="submit"
                disabled={isLoading || !input.trim()}
                className="flex-shrink-0 w-10 h-10 sm:w-11 sm:h-11 rounded-2xl bg-themeAccent hover:bg-themeAccentHover disabled:bg-slate-200 disabled:text-slate-400 text-white flex items-center justify-center shadow-sm hover:shadow-md hover:scale-[1.03] active:scale-[0.95] transition-all duration-200"
              >
                {isLoading ? (
                  <RefreshCw className="w-4 h-4 sm:w-5 sm:h-5 animate-spin" />
                ) : (
                  <Send className="w-4 h-4 sm:w-5 sm:h-5" />
                )}
              </button>
            </form>

            <div className="hidden sm:block text-center">
              <span className="text-[10px] text-themeTextSecondary select-none">
                Enter to send · Shift+Enter for new line · Ctrl+K to focus · Responses stream in real-time
              </span>
            </div>
          </div>
        </footer>
      </div>
    </div>
  );
}

export default App;
