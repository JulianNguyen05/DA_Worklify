import axiosClient from '@/services/axiosClient';
import { getAccessToken, clearSession } from '@/features/auth/session';
import { showUpgradePrompt } from '@/features/subscription/upgradePrompt';
import { tx } from '@/i18n';

const API_BASE = import.meta.env.VITE_API_BASE_URL || 'http://localhost:8080/api/v1';

/**
 * Tách các sự kiện SSE hoàn chỉnh khỏi phần đã nhận ("event: x\ndata: {...}\n\n").
 * Trả về { events: [{ event, data }], rest } — rest là phần chưa đủ một sự kiện, ghép với đoạn nhận sau.
 */
export function parseSseBuffer(buffer) {
  const normalized = buffer.replace(/\r\n/g, '\n');
  const blocks = normalized.split('\n\n');
  const rest = blocks.pop();
  const events = [];
  for (const block of blocks) {
    let event = 'message';
    const dataLines = [];
    for (const line of block.split('\n')) {
      if (line.startsWith('event:')) event = line.slice(6).trim();
      else if (line.startsWith('data:')) dataLines.push(line.slice(5).replace(/^ /, ''));
    }
    if (!dataLines.length) continue;
    let data = dataLines.join('\n');
    try {
      data = JSON.parse(data);
    } catch {
      // giữ nguyên chuỗi
    }
    events.push({ event, data });
  }
  return { events, rest };
}

/** Lỗi trả về trước khi stream bắt đầu (400/402/404/429/503...). */
export class ChatRequestError extends Error {
  constructor(message, status) {
    super(message);
    this.status = status;
  }
}

const chatService = {
  listConversations: (page = 0, size = 20) =>
    axiosClient.get('/chat/conversations', { params: { page, size } }).then((r) => r.data),

  getMessages: (conversationId) =>
    axiosClient.get(`/chat/conversations/${conversationId}/messages`).then((r) => r.data),

  deleteConversation: (conversationId) =>
    axiosClient.delete(`/chat/conversations/${conversationId}`).then((r) => r.data),

  /**
   * Gửi câu hỏi và nhận câu trả lời dần. axios trên trình duyệt không đọc được stream nên dùng fetch.
   * handlers: onStart({conversationId, title, jobs}), onDelta(text), onDone({messageId}), onError(message).
   * Ném ChatRequestError nếu server từ chối trước khi bắt đầu; AbortError nếu bị huỷ bằng signal.
   */
  async sendMessage({ conversationId, message }, handlers = {}, signal) {
    const token = getAccessToken();
    const response = await fetch(`${API_BASE}/chat/messages`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        // Có application/json để lỗi trước khi stream (402, 429...) vẫn trả về được JSON
        Accept: 'text/event-stream, application/json',
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      body: JSON.stringify({ conversationId: conversationId ?? null, message }),
      signal,
    });

    if (!response.ok || !(response.headers.get('content-type') || '').includes('text/event-stream')) {
      let body = null;
      try {
        body = await response.json();
      } catch {
        // không phải JSON
      }
      const msg = body?.message || tx('Trợ lý AI đang không hoạt động, vui lòng thử lại sau.');
      if (response.status === 401 && token) {
        clearSession();
        window.location.href = '/auth/login';
      }
      if (response.status === 402) showUpgradePrompt(msg);
      throw new ChatRequestError(msg, response.status);
    }

    const reader = response.body.getReader();
    const decoder = new TextDecoder('utf-8');
    let buffer = '';
    let finished = false;
    while (!finished) {
      const { value, done } = await reader.read();
      if (done) break;
      buffer += decoder.decode(value, { stream: true });
      const { events, rest } = parseSseBuffer(buffer);
      buffer = rest;
      for (const { event, data } of events) {
        if (event === 'start') handlers.onStart?.(data);
        else if (event === 'delta') handlers.onDelta?.(data?.text ?? '');
        else if (event === 'done') {
          finished = true;
          handlers.onDone?.(data);
        } else if (event === 'error') {
          finished = true;
          handlers.onError?.(data?.message || tx('Trợ lý AI bị gián đoạn, vui lòng thử lại.'));
        }
      }
    }
    if (!finished) {
      handlers.onError?.(tx('Mất kết nối với trợ lý AI, vui lòng thử lại.'));
    }
  },
};

export default chatService;
