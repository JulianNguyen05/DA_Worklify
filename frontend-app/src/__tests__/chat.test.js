import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import chatService, { ChatRequestError, parseSseBuffer } from '@/features/chat/chatService';
import { isKnownRoute, toBlocks, tokenizeInline } from '@/components/shared/ChatWidget/ChatMarkdown';
import { conversationAfterTurn, dropFailedTurns } from '@/components/shared/ChatWidget';

describe('parseSseBuffer', () => {
  it('tách các sự kiện hoàn chỉnh và giữ lại phần dở', () => {
    const { events, rest } = parseSseBuffer(
      'event: start\ndata: {"conversationId":5,"jobs":[]}\n\nevent: delta\ndata: {"text":"Xin "}\n\nevent: del',
    );
    expect(events).toEqual([
      { event: 'start', data: { conversationId: 5, jobs: [] } },
      { event: 'delta', data: { text: 'Xin ' } },
    ]);
    expect(rest).toBe('event: del');
  });

  it('chấp nhận CRLF và data không phải JSON', () => {
    const { events, rest } = parseSseBuffer('data: chào\r\n\r\n');
    expect(events).toEqual([{ event: 'message', data: 'chào' }]);
    expect(rest).toBe('');
  });
});

describe('ChatMarkdown', () => {
  it('nhận chữ đậm và đường dẫn nội bộ', () => {
    expect(tokenizeInline('Vào **Hồ sơ** ở /candidate/profile.')).toEqual([
      { type: 'text', value: 'Vào ' },
      { type: 'bold', value: 'Hồ sơ' },
      { type: 'text', value: ' ở ' },
      { type: 'link', value: '/candidate/profile' },
      { type: 'text', value: '.' },
    ]);
  });

  it('không biến đường dẫn lạ hay "triệu/tháng" thành link', () => {
    expect(tokenizeInline('lương 20 triệu/tháng, xem /etc/passwd')
      .filter((t) => t.type === 'link')).toEqual([]);
  });

  it('chỉ tạo link cho route có thật, đường dẫn bịa hiện như chữ', () => {
    expect(tokenizeInline('Vào /employer/ai-ranking để xem')).toEqual([
      { type: 'text', value: 'Vào /employer/ai-ranking để xem' },
    ]);
    expect(['/jobs/28', '/employer/applications', '/candidate/cv-manager'].every(isKnownRoute)).toBe(true);
    expect(['/jobs/front-end-developer', '/employer/ai-ranking', '/candidate', '/admin/users'].some(isKnownRoute))
      .toBe(false);
  });

  it('xử lý link markdown: route thật thành link có nhãn, route bịa chỉ giữ chữ', () => {
    expect(tokenizeInline('Xem [Frontend Developer](/jobs/front-end-developer-reactjs) hoặc [tin 28](/jobs/28)'))
      .toEqual([
        { type: 'text', value: 'Xem Frontend Developer hoặc ' },
        { type: 'link', value: '/jobs/28', label: 'tin 28' },
      ]);
    expect(tokenizeInline('**[Data Analyst](/jobs/data-analyst)**')).toEqual([{ type: 'bold', value: 'Data Analyst' }]);
  });

  it('gom gạch đầu dòng và danh sách số', () => {
    expect(toBlocks('Gợi ý:\n- Một\n- Hai\n\n1. Ba\n2. Bốn')).toEqual([
      { type: 'p', text: 'Gợi ý:' },
      { type: 'ul', items: ['Một', 'Hai'] },
      { type: 'gap' },
      { type: 'ol', items: ['Ba', 'Bốn'] },
    ]);
  });
});

describe('chatService.sendMessage', () => {
  const encoder = new TextEncoder();
  const streamOf = (...chunks) => new ReadableStream({
    start(controller) {
      chunks.forEach((c) => controller.enqueue(encoder.encode(c)));
      controller.close();
    },
  });

  beforeEach(() => {
    vi.stubGlobal('localStorage', {
      getItem: () => JSON.stringify({ accessToken: 'tok', role: 'CANDIDATE', userId: 1 }),
      setItem: () => {},
      removeItem: () => {},
    });
  });

  afterEach(() => vi.unstubAllGlobals());

  it('gửi token và đọc stream bị cắt giữa sự kiện', async () => {
    const fetchMock = vi.fn().mockResolvedValue(new Response(
      streamOf('event: start\ndata: {"conversationId":9,"title":"t","jobs":[{"id":1}]}\n\nevent: del',
        'ta\ndata: {"text":"Chào "}\n\nevent: delta\ndata: {"text":"bạn"}\n\n',
        'event: done\ndata: {"messageId":42}\n\n'),
      { status: 200, headers: { 'Content-Type': 'text/event-stream;charset=UTF-8' } },
    ));
    vi.stubGlobal('fetch', fetchMock);
    const seen = { deltas: [] };

    await chatService.sendMessage({ conversationId: null, message: 'hi' }, {
      onStart: (d) => { seen.start = d; },
      onDelta: (t) => seen.deltas.push(t),
      onDone: (d) => { seen.done = d; },
      onError: (m) => { seen.error = m; },
    });

    const [, init] = fetchMock.mock.calls[0];
    expect(init.headers.Authorization).toBe('Bearer tok');
    expect(JSON.parse(init.body)).toEqual({ conversationId: null, message: 'hi' });
    expect(seen.start.conversationId).toBe(9);
    expect(seen.deltas).toEqual(['Chào ', 'bạn']);
    expect(seen.done).toEqual({ messageId: 42 });
    expect(seen.error).toBeUndefined();
  });

  it('báo lỗi khi stream kết thúc mà chưa có done', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response(
      streamOf('event: start\ndata: {"conversationId":1,"jobs":[]}\n\n'),
      { status: 200, headers: { 'Content-Type': 'text/event-stream' } },
    )));
    const onError = vi.fn();
    await chatService.sendMessage({ message: 'hi' }, { onError });
    expect(onError).toHaveBeenCalledOnce();
  });

  it('ném ChatRequestError kèm thông báo của server khi bị từ chối trước khi stream', async () => {
    vi.stubGlobal('fetch', vi.fn().mockImplementation(async () => new Response(
      JSON.stringify({ code: 503, message: 'Trợ lý AI đang bận' }),
      { status: 503, headers: { 'Content-Type': 'application/json' } },
    )));
    await expect(chatService.sendMessage({ message: 'hi' }, {}))
      .rejects.toMatchObject({ message: 'Trợ lý AI đang bận', status: 503 });
    await expect(chatService.sendMessage({ message: 'hi' }, {})).rejects.toBeInstanceOf(ChatRequestError);
  });
});

describe('dropFailedTurns', () => {
  it('bỏ câu hỏi bị lỗi cùng khung lỗi, giữ lượt thành công và câu trả lời bị dừng giữa chừng', () => {
    const list = [
      { id: 1, sender: 'USER', content: 'a' },
      { id: 2, sender: 'ASSISTANT', content: 'ok' },
      { id: 3, sender: 'USER', content: 'b' },
      { id: 4, sender: 'ASSISTANT', content: '', error: 'Đã dừng.' },
      { id: 5, sender: 'USER', content: 'c' },
      { id: 6, sender: 'ASSISTANT', content: 'một phần', interrupted: true },
    ];
    expect(dropFailedTurns(list).map((m) => m.id)).toEqual([1, 2, 5, 6]);
  });
});

describe('conversationAfterTurn', () => {
  it('lượt đầu xong thì giữ id mới', () => {
    expect(conversationAfterTurn({ sentId: null, startedId: 7, completed: true })).toBe(7);
  });

  it('lượt đầu bị Dừng / lỗi thì quên id (server đã xoá cuộc trò chuyện rỗng)', () => {
    expect(conversationAfterTurn({ sentId: null, startedId: 7, completed: false })).toBeNull();
    expect(conversationAfterTurn({ sentId: null, startedId: null, completed: false })).toBeNull();
  });

  it('lượt sau lỗi thì giữ cuộc trò chuyện cũ, trừ khi server báo 404', () => {
    expect(conversationAfterTurn({ sentId: 5, startedId: 5, completed: false })).toBe(5);
    expect(conversationAfterTurn({ sentId: 5, startedId: null, completed: false, notFound: true })).toBeNull();
  });
});
