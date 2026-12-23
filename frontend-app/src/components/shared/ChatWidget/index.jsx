import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import {
  Bot, MessageCircle, X, History, SquarePen, Send, Square, Trash2, MapPin, Wallet, ArrowLeft,
  LogIn, RotateCcw, Loader2,
} from 'lucide-react';
import chatService, { ChatRequestError } from '@/features/chat/chatService';
import { getSession } from '@/features/auth/session';
import { notifyPlanChanged } from '@/features/subscription/planMeta';
import PlanQuotaHint from '@/components/shared/PlanQuotaHint';
import Avatar from '@/components/common/Avatar';
import { getFileUrl } from '@/utils/fileUrl';
import { cn } from '@/utils/cn';
import { tx } from '@/i18n';
import { WORK_TYPE_LABEL } from "@/components/shared/jobLabels";
import ChatMarkdown from './ChatMarkdown';
import { confirmDialog } from '@/components/common/ConfirmDialog';
import { formatTimeDayMonth } from '@/utils/formatDate';

const MAX_LENGTH = 1000;
// Trình tạo CV là trang soạn thảo toàn màn hình, nút nổi sẽ che thanh công cụ
const HIDDEN_PREFIXES = ['/auth', '/cv-print', '/admin', '/candidate/cv-builder'];

const SUGGESTIONS = {
  CANDIDATE: [
    tx('Tìm việc Java ở Hà Nội lương trên 20 triệu'),
    tx('Có việc nào phù hợp với hồ sơ của tôi?'),
    tx('Làm sao tạo CV trên Worklify?'),
  ],
  EMPLOYER: [
    tx('Làm sao đăng tin tuyển dụng?'),
    tx('Tin của tôi bị từ chối thì làm gì?'),
    tx('Gói Pro cho nhà tuyển dụng có gì?'),
  ],
};


const currentKey = (userId) => `worklify.chat.current.${userId}`;

/** Bỏ các lượt hỏi không có câu trả lời (khung lỗi và câu hỏi ngay trước nó): chúng không được lưu ở server. */
export function dropFailedTurns(list) {
  const result = [];
  for (const m of list) {
    if (m.error) {
      const prev = result[result.length - 1];
      if (prev?.sender === 'USER') result.pop();
      continue;
    }
    result.push(m);
  }
  return result;
}

/**
 * Cuộc trò chuyện nào còn dùng được sau một lượt gửi. Server chỉ lưu lượt hỏi khi trả lời xong; lượt ĐẦU
 * của cuộc trò chuyện mới mà lỗi / bị Dừng thì server xoá luôn cuộc trò chuyện rỗng, nên client phải quên
 * id đó (nếu không câu sau và tải lịch sử đều 404). Server báo 404 (cuộc trò chuyện đã bị xoá ở nơi khác)
 * thì cũng bắt đầu cuộc trò chuyện mới.
 *   sentId: id đã gửi đi (null = lượt đầu), startedId: id nhận ở sự kiện start, completed: đã nhận done.
 */
export function conversationAfterTurn({ sentId, startedId, completed, notFound }) {
  if (completed) return startedId ?? sentId ?? null;
  if (notFound) return null;
  if (sentId == null) return null;
  return sentId;
}

/**
 * Trợ lý Worklify: nút nổi góc phải dưới, mở khung chat. Chỉ ứng viên và nhà tuyển dụng đã đăng nhập
 * mới chat được; khách thấy lời mời đăng nhập; admin và các trang đăng nhập / in CV không hiện.
 * Câu trả lời đến dần qua SSE (chatService.sendMessage); LLM chạy CPU nên có thể mất 30–60 giây.
 */
export default function ChatWidget() {
  const location = useLocation();
  const session = getSession();
  const role = session?.role || null;

  if (HIDDEN_PREFIXES.some((p) => location.pathname.startsWith(p)) || role === 'ADMIN') return null;
  // key theo người dùng: đăng xuất / đổi tài khoản thì xoá sạch trạng thái chat
  return <ChatWidgetInner key={session?.userId ?? 'guest'} session={session} role={role} />;
}

function ChatWidgetInner({ session, role }) {
  const [open, setOpen] = useState(false);
  const canChat = role === 'CANDIDATE' || role === 'EMPLOYER';

  return (
    <>
      {open && (
        <div
          role="dialog"
          aria-label={tx('Trợ lý Worklify')}
          className="fixed inset-x-2 bottom-[calc(4.5rem+var(--chat-lift))] z-[60] flex h-[min(600px,calc(100dvh-6rem-var(--chat-lift)))] flex-col overflow-hidden rounded-2xl border border-slate-200 bg-surface shadow-pop sm:inset-x-auto sm:right-5 sm:w-[400px]"
        >
          {canChat
            ? <ChatPanel userId={session.userId} role={role} onClose={() => setOpen(false)} />
            : <GuestPanel onClose={() => setOpen(false)} />}
        </div>
      )}
      <button
        type="button"
        data-chat-button
        onClick={() => setOpen((v) => !v)}
        aria-label={open ? tx('Đóng trợ lý') : tx('Mở Trợ lý Worklify')}
        aria-expanded={open}
        className="fixed bottom-[calc(1rem+var(--chat-lift))] right-4 z-[60] inline-flex h-12 w-12 items-center justify-center rounded-full bg-brand-600 text-white shadow-pop transition hover:bg-brand-700 focus:outline-none focus-visible:ring-4 focus-visible:ring-brand-200 sm:right-5"
      >
        {open ? <X className="h-6 w-6" /> : <MessageCircle className="h-6 w-6" />}
      </button>
    </>
  );
}

function PanelHeader({ title, subtitle, onClose, children }) {
  return (
    <div className="flex items-center gap-2 border-b border-slate-200 px-3 py-2.5">
      <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-brand-50 text-brand-600">
        <Bot className="h-5 w-5" />
      </span>
      <div className="min-w-0 flex-1">
        <p className="truncate text-sm font-semibold text-slate-900">{title}</p>
        {subtitle && <p className="truncate text-xs text-slate-500">{subtitle}</p>}
      </div>
      {children}
      <IconButton label={tx('Đóng')} onClick={onClose}><X className="h-4 w-4" /></IconButton>
    </div>
  );
}

function IconButton({ label, onClick, children, disabled }) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      title={label}
      aria-label={label}
      className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-slate-500 transition hover:bg-slate-100 hover:text-slate-800 disabled:opacity-40"
    >
      {children}
    </button>
  );
}

function GuestPanel({ onClose }) {
  const location = useLocation();
  return (
    <>
      <PanelHeader title={tx('Trợ lý Worklify')} subtitle={tx('Hỏi đáp và tìm việc bằng câu hỏi tự nhiên')} onClose={onClose} />
      <div className="flex flex-1 flex-col items-center justify-center gap-3 px-6 text-center">
        <span className="inline-flex h-14 w-14 items-center justify-center rounded-full bg-brand-50 text-brand-600">
          <LogIn className="h-6 w-6" />
        </span>
        <p className="text-sm font-semibold text-slate-900">{tx('Đăng nhập để trò chuyện với Trợ lý Worklify')}</p>
        <p className="text-sm text-slate-500">
          {tx('Trợ lý giúp bạn tìm việc theo câu hỏi tự nhiên, gợi ý việc hợp hồ sơ và hướng dẫn dùng Worklify. Lịch sử trò chuyện được lưu lại để xem sau.')}
        </p>
        <div className="mt-2 flex gap-2">
          <Link to="/auth/login" state={{ from: location }} onClick={onClose}
            className="rounded-lg bg-brand-600 px-4 py-2 text-sm font-semibold text-white hover:bg-brand-700">
            {tx('Đăng nhập')}
          </Link>
          <Link to="/auth/register" onClick={onClose}
            className="rounded-lg border border-slate-200 px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50">
            {tx('Đăng ký')}
          </Link>
        </div>
      </div>
    </>
  );
}

function ChatPanel({ userId, role, onClose }) {
  const [view, setView] = useState('chat'); // chat | history
  const [conversationId, setConversationId] = useState(() => {
    const saved = Number(sessionStorage.getItem(currentKey(userId)));
    return Number.isFinite(saved) && saved > 0 ? saved : null;
  });
  const [messages, setMessages] = useState([]);
  const [loadingHistory, setLoadingHistory] = useState(false);
  const [input, setInput] = useState('');
  const [pending, setPending] = useState(null); // { phase: 'analyzing' | 'writing' | 'streaming', startedAt }
  const [elapsed, setElapsed] = useState(0);
  const abortRef = useRef(null);
  const listRef = useRef(null);
  const inputRef = useRef(null);
  const busy = pending !== null;

  // Mở lại cuộc trò chuyện đang dở sau khi tải lại trang
  useEffect(() => {
    if (conversationId) sessionStorage.setItem(currentKey(userId), String(conversationId));
    else sessionStorage.removeItem(currentKey(userId));
  }, [conversationId, userId]);

  const loadConversation = useCallback(async (id) => {
    setLoadingHistory(true);
    try {
      const res = await chatService.getMessages(id);
      setMessages((res.data || []).map((m) => ({
        id: m.id, sender: m.sender, content: m.content, jobs: m.jobs || [],
      })));
      setConversationId(id);
    } catch {
      setConversationId(null);
      setMessages([]);
    } finally {
      setLoadingHistory(false);
    }
  }, []);

  useEffect(() => {
    if (conversationId) loadConversation(conversationId);
    // chỉ chạy lần đầu mở khung
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => () => abortRef.current?.abort(), []);

  useEffect(() => {
    if (!pending) return undefined;
    const timer = setInterval(() => setElapsed(Math.floor((Date.now() - pending.startedAt) / 1000)), 1000);
    return () => clearInterval(timer);
  }, [pending]);

  useEffect(() => {
    const el = listRef.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [messages, pending, view]);

  useEffect(() => {
    if (view === 'chat' && !busy) inputRef.current?.focus();
  }, [view, busy]);

  const updateLast = (patch) => setMessages((list) => {
    const copy = [...list];
    const last = copy[copy.length - 1];
    copy[copy.length - 1] = { ...last, ...(typeof patch === 'function' ? patch(last) : patch) };
    return copy;
  });

  const send = async (text) => {
    const question = (text ?? input).trim();
    if (!question || busy) return;
    setInput('');
    setElapsed(0);
    setPending({ phase: 'analyzing', startedAt: Date.now() });
    setMessages((list) => [
      ...dropFailedTurns(list),
      { id: `u-${Date.now()}`, sender: 'USER', content: question, jobs: [] },
    ]);
    const controller = new AbortController();
    abortRef.current = controller;
    const sentId = conversationId;
    let started = false;
    let startedId = null;
    let completed = false;
    let notFound = false;
    try {
      await chatService.sendMessage({ conversationId: sentId, message: question }, {
        onStart: (data) => {
          started = true;
          startedId = data.conversationId;
          setConversationId(data.conversationId);
          setPending((p) => p && { ...p, phase: 'writing' });
          setMessages((list) => [...list, {
            id: `a-${Date.now()}`, sender: 'ASSISTANT', content: '', jobs: data.jobs || [], streaming: true,
          }]);
        },
        onDelta: (delta) => {
          setPending((p) => p && p.phase !== 'streaming' ? { ...p, phase: 'streaming' } : p);
          updateLast((last) => ({ content: last.content + delta }));
        },
        onDone: (data) => {
          completed = true;
          updateLast({ id: data?.messageId ?? `a-${Date.now()}`, streaming: false });
          notifyPlanChanged();
        },
        onError: (message) => {
          updateLast((last) => (last.content
            ? { streaming: false, interrupted: true }
            : { streaming: false, error: message, retry: question }));
        },
      }, controller.signal);
    } catch (err) {
      const aborted = err?.name === 'AbortError';
      if (started) {
        updateLast((last) => ({ streaming: false, interrupted: aborted || Boolean(last.content),
          ...(last.content ? {} : { error: aborted ? tx('Đã dừng.') : tx('Mất kết nối với trợ lý AI, vui lòng thử lại.'), stopped: aborted, retry: question }) }));
      } else if (err instanceof ChatRequestError && err.status === 404 && sentId != null) {
        // Cuộc trò chuyện không còn trên server: chuyển sang cuộc trò chuyện mới, Thử lại sẽ gửi như lượt đầu
        notFound = true;
        setMessages([
          { id: `u-${Date.now()}`, sender: 'USER', content: question, jobs: [] },
          { id: `e-${Date.now()}`, sender: 'ASSISTANT', content: '', jobs: [], retry: question,
            error: tx('Cuộc trò chuyện này không còn tồn tại. Bấm Thử lại để hỏi trong cuộc trò chuyện mới.') },
        ]);
      } else if (!aborted) {
        const message = err instanceof ChatRequestError ? err.message : tx('Không kết nối được máy chủ, vui lòng thử lại.');
        setMessages((list) => [...list, { id: `e-${Date.now()}`, sender: 'ASSISTANT', content: '', jobs: [], error: message, retry: question }]);
      }
    } finally {
      abortRef.current = null;
      setPending(null);
      // Về null thì effect theo conversationId xoá luôn khỏi sessionStorage
      setConversationId(conversationAfterTurn({ sentId, startedId, completed, notFound }));
    }
  };

  const stop = () => abortRef.current?.abort();

  const newChat = () => {
    if (busy) return;
    setConversationId(null);
    setMessages([]);
    setView('chat');
  };

  const openConversation = (id) => {
    setView('chat');
    if (id !== conversationId || messages.length === 0) loadConversation(id);
  };

  const onKeyDown = (e) => {
    if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) {
      e.preventDefault();
      send();
    }
  };

  const quotaFeature = role === 'EMPLOYER' ? 'EMPLOYER_CHATBOT_PER_MONTH' : 'CHATBOT_PER_MONTH';

  if (view === 'history') {
    return (
      <HistoryView
        currentId={conversationId}
        onBack={() => setView('chat')}
        onOpen={openConversation}
        onDeleted={(id) => { if (id === conversationId) newChat(); }}
        onClose={onClose}
      />
    );
  }

  return (
    <>
      <PanelHeader title={tx('Trợ lý Worklify')} subtitle={tx('Trả lời bằng AI, có thể chưa chính xác')} onClose={onClose}>
        <IconButton label={tx('Lịch sử trò chuyện')} onClick={() => setView('history')} disabled={busy}>
          <History className="h-4 w-4" />
        </IconButton>
        <IconButton label={tx('Cuộc trò chuyện mới')} onClick={newChat} disabled={busy}>
          <SquarePen className="h-4 w-4" />
        </IconButton>
      </PanelHeader>

      <div ref={listRef} className="flex-1 space-y-3 overflow-y-auto px-3 py-3" aria-live="polite">
        {loadingHistory && (
          <div className="flex justify-center py-6 text-slate-400"><Loader2 className="h-5 w-5 animate-spin" /></div>
        )}
        {!loadingHistory && messages.length === 0 && (
          <Welcome role={role} onPick={(q) => send(q)} />
        )}
        {messages.map((m) => (
          <MessageBubble key={m.id} message={m} onRetry={() => send(m.retry)} onNavigate={onClose} busy={busy} />
        ))}
        {pending && pending.phase !== 'streaming' && (
          <WaitingIndicator phase={pending.phase} elapsed={elapsed} />
        )}
      </div>

      <div className="border-t border-slate-200 p-3">
        <div className="flex items-end gap-2">
          <textarea
            ref={inputRef}
            rows={1}
            value={input}
            maxLength={MAX_LENGTH}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={onKeyDown}
            disabled={busy}
            placeholder={tx('Nhập câu hỏi… (Enter để gửi)')}
            aria-label={tx('Câu hỏi cho trợ lý')}
            className="max-h-32 min-h-[40px] flex-1 resize-none rounded-xl border border-slate-200 bg-surface px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-brand-400 focus:outline-none focus:ring-2 focus:ring-brand-100 disabled:opacity-60"
          />
          {busy ? (
            <button type="button" onClick={stop} title={tx('Dừng')} aria-label={tx('Dừng')}
              className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-slate-200 text-slate-700 hover:bg-slate-100">
              <Square className="h-4 w-4 fill-current" />
            </button>
          ) : (
            <button type="button" onClick={() => send()} disabled={!input.trim()} title={tx('Gửi')} aria-label={tx('Gửi')}
              className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-brand-600 text-white hover:bg-brand-700 disabled:opacity-40">
              <Send className="h-4 w-4" />
            </button>
          )}
        </div>
        <div className="mt-1.5 flex items-center justify-between gap-2">
          <PlanQuotaHint feature={quotaFeature} />
          {input.length > MAX_LENGTH - 200 && (
            <span className="ml-auto text-xs text-slate-400">{input.length}/{MAX_LENGTH}</span>
          )}
        </div>
      </div>
    </>
  );
}

function Welcome({ role, onPick }) {
  return (
    <div className="px-1 py-2">
      <p className="text-sm font-semibold text-slate-900">{tx('Xin chào! Mình là Trợ lý Worklify.')}</p>
      <p className="mt-1 text-sm text-slate-600">
        {role === 'CANDIDATE'
          ? tx('Mình có thể tìm việc theo câu hỏi của bạn, gợi ý việc hợp hồ sơ và hướng dẫn dùng Worklify.')
          : tx('Mình có thể hướng dẫn đăng tin, xử lý hồ sơ ứng tuyển và chọn gói dịch vụ.')}
      </p>
      <div className="mt-3 flex flex-col gap-2">
        {(SUGGESTIONS[role] || []).map((q) => (
          <button key={q} type="button" onClick={() => onPick(q)}
            className="rounded-xl border border-slate-200 px-3 py-2 text-left text-sm text-slate-700 transition hover:border-brand-300 hover:bg-brand-50 hover:text-brand-700">
            {q}
          </button>
        ))}
      </div>
    </div>
  );
}

function WaitingIndicator({ phase, elapsed }) {
  return (
    <div className="flex items-start gap-2" role="status">
      <span className="mt-0.5 inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-brand-50 text-brand-600">
        <Bot className="h-4 w-4" />
      </span>
      <div className="rounded-2xl rounded-tl-sm bg-slate-100 px-3 py-2 text-sm text-slate-600">
        <div className="flex items-center gap-2">
          <Loader2 className="h-4 w-4 animate-spin text-brand-600" />
          <span>
            {phase === 'analyzing'
              ? tx('Đang đọc câu hỏi…')
              : tx('Trợ lý đang soạn câu trả lời… {{s}} giây', { s: elapsed })}
          </span>
        </div>
        {elapsed >= 8 && (
          <p className="mt-1 text-xs text-slate-500">
            {tx('AI chạy trên máy chủ riêng nên có thể mất 30–60 giây. Bạn có thể bấm Dừng để hỏi câu khác.')}
          </p>
        )}
      </div>
    </div>
  );
}

function MessageBubble({ message, onRetry, onNavigate, busy }) {
  if (message.sender === 'USER') {
    return (
      <div className="flex justify-end">
        <p className="max-w-[85%] whitespace-pre-wrap break-words rounded-2xl rounded-tr-sm bg-brand-600 px-3 py-2 text-sm text-white">
          {message.content}
        </p>
      </div>
    );
  }
  return (
    <div className="flex items-start gap-2">
      <span className="mt-0.5 inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-brand-50 text-brand-600">
        <Bot className="h-4 w-4" />
      </span>
      <div className="min-w-0 max-w-[85%] flex-1 space-y-2">
        {message.content && (
          <div className="rounded-2xl rounded-tl-sm bg-slate-100 px-3 py-2 text-sm text-slate-800">
            <ChatMarkdown text={message.content} onNavigate={onNavigate} />
            {message.streaming && <span className="ml-0.5 inline-block h-3.5 w-1.5 animate-pulse bg-slate-400 align-middle" />}
            {message.interrupted && <p className="mt-1 text-xs italic text-slate-500">{tx('(Câu trả lời bị dừng giữa chừng)')}</p>}
          </div>
        )}
        {message.jobs?.length > 0 && (
          <div className="space-y-1.5">
            {message.jobs.map((job) => <JobMiniCard key={job.id} job={job} onNavigate={onNavigate} />)}
          </div>
        )}
        {message.error && (
          <div className={cn('rounded-2xl rounded-tl-sm border px-3 py-2 text-sm',
            message.stopped ? 'border-slate-200 bg-slate-50 text-slate-600' : 'border-rose-200 bg-rose-50 text-rose-700')}>
            <p>{message.error}</p>
            {message.retry && (
              <button type="button" onClick={onRetry} disabled={busy}
                className="mt-1.5 inline-flex items-center gap-1 text-xs font-semibold hover:underline disabled:opacity-50">
                <RotateCcw className="h-3.5 w-3.5" /> {tx('Thử lại')}
              </button>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

function JobMiniCard({ job, onNavigate }) {
  return (
    <Link
      to={`/jobs/${job.id}`}
      onClick={onNavigate}
      className="flex items-start gap-2 rounded-xl border border-slate-200 bg-surface p-2 transition hover:border-brand-300 hover:bg-brand-50/40"
    >
      <Avatar src={job.logoUrl ? getFileUrl(job.logoUrl) : null} name={job.companyName || job.title} size="sm" square />
      <div className="min-w-0 flex-1">
        <p className="truncate text-sm font-semibold text-slate-900">{job.title}</p>
        {job.companyName && <p className="truncate text-xs text-slate-500">{job.companyName}</p>}
        <div className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-slate-500">
          {job.location && <span className="inline-flex items-center gap-0.5"><MapPin className="h-3 w-3" />{job.location}</span>}
          {job.salaryRange && <span className="inline-flex items-center gap-0.5"><Wallet className="h-3 w-3" />{job.salaryRange}</span>}
          {job.workType && WORK_TYPE_LABEL[job.workType] && <span>{WORK_TYPE_LABEL[job.workType]}</span>}
        </div>
      </div>
      {!job.openForApplications && (
        <span className="shrink-0 rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-500">{tx('Đã đóng')}</span>
      )}
    </Link>
  );
}

function HistoryView({ currentId, onBack, onOpen, onDeleted, onClose }) {
  const [items, setItems] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    let alive = true;
    chatService.listConversations(0, 30)
      .then((res) => { if (alive) setItems(res.data?.content || []); })
      .catch(() => { if (alive) setError(tx('Không tải được lịch sử trò chuyện.')); });
    return () => { alive = false; };
  }, []);

  const remove = async (id) => {
    if (!(await confirmDialog({ title: tx("Xoá cuộc trò chuyện"), message: tx('Xoá cuộc trò chuyện này?'), confirmText: tx("Xoá"), danger: true }))) return;
    try {
      await chatService.deleteConversation(id);
      setItems((list) => list.filter((c) => c.id !== id));
      onDeleted(id);
    } catch {
      setError(tx('Không xoá được cuộc trò chuyện.'));
    }
  };

  const formatTime = (iso) => formatTimeDayMonth(iso);

  return (
    <>
      <PanelHeader title={tx('Lịch sử trò chuyện')} onClose={onClose}>
        <IconButton label={tx('Quay lại')} onClick={onBack}><ArrowLeft className="h-4 w-4" /></IconButton>
      </PanelHeader>
      <div className="flex-1 overflow-y-auto p-2">
        {error && <p className="px-2 py-2 text-sm text-rose-600">{error}</p>}
        {items === null && !error && (
          <div className="flex justify-center py-6 text-slate-400"><Loader2 className="h-5 w-5 animate-spin" /></div>
        )}
        {items?.length === 0 && (
          <p className="px-2 py-6 text-center text-sm text-slate-500">{tx('Chưa có cuộc trò chuyện nào.')}</p>
        )}
        {items?.map((c) => (
          <div key={c.id} className={cn('group flex items-center gap-1 rounded-xl px-2 py-1.5 hover:bg-slate-100', c.id === currentId && 'bg-brand-50')}>
            <button type="button" onClick={() => onOpen(c.id)} className="min-w-0 flex-1 text-left">
              <p className="truncate text-sm font-medium text-slate-800">{c.title}</p>
              <p className="text-xs text-slate-500">{formatTime(c.updatedAt)}</p>
            </button>
            <IconButton label={tx('Xoá')} onClick={() => remove(c.id)}><Trash2 className="h-4 w-4" /></IconButton>
          </div>
        ))}
      </div>
    </>
  );
}
