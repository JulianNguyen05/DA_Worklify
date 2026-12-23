import React, { useState } from 'react';
import toast from 'react-hot-toast';
import { CalendarClock, Check } from 'lucide-react';
import Button from '@/components/common/Button';
import interviewService from '@/features/interview/interviewService';
import { isPast } from '@/utils/serverDate';
import { tx } from '@/i18n';
import InterviewCard from './InterviewCard';

/** Lịch phỏng vấn ở trang của ứng viên, kèm nút xác nhận / xin đổi lịch khi còn trả lời được. */
export default function InterviewReply({ application, onUpdated }) {
  const { interview } = application;
  const [asking, setAsking] = useState(false);
  const [message, setMessage] = useState('');
  const [sending, setSending] = useState(null);

  const open = application.status === 'INTERVIEW_SCHEDULED' && !isPast(interview.scheduledAt);
  const canConfirm = open && interview.status === 'PROPOSED';
  const canAskChange = open && interview.status !== 'CHANGE_REQUESTED';

  const send = async (action) => {
    if (sending) return;
    setSending(action);
    try {
      const res = await interviewService.respond(application.id, {
        action, revision: interview.revision, message: action === 'REQUEST_CHANGE' ? message.trim() : null,
      });
      toast.success(action === 'CONFIRM' ? tx("Đã xác nhận lịch phỏng vấn") : tx("Đã gửi yêu cầu đổi lịch"));
      setAsking(false);
      setMessage('');
      onUpdated(res.data);
    } catch (err) {
      toast.error(err.response?.data?.message || tx("Không gửi được câu trả lời, vui lòng thử lại."));
    } finally {
      setSending(null);
    }
  };

  return (
    <InterviewCard interview={interview}>
      {asking ? (
        <form className="w-full space-y-2" onSubmit={(e) => { e.preventDefault(); send('REQUEST_CHANGE'); }}>
          <label htmlFor={`iv-reply-${application.id}`} className="block font-medium text-slate-900">
            {tx("Lý do và thời gian bạn có thể tham gia")}
          </label>
          <textarea id={`iv-reply-${application.id}`} rows={3} maxLength={1000} required autoFocus
            className="field-input h-auto py-2" value={message} onChange={(e) => setMessage(e.target.value)} />
          <div className="flex gap-2">
            <Button type="submit" size="sm" isLoading={sending === 'REQUEST_CHANGE'} disabled={!message.trim()}>{tx("Gửi yêu cầu")}</Button>
            <Button type="button" size="sm" variant="outline" onClick={() => setAsking(false)}>{tx("Huỷ")}</Button>
          </div>
        </form>
      ) : (canConfirm || canAskChange) && (
        <>
          {canConfirm && (
            <Button size="sm" isLoading={sending === 'CONFIRM'} onClick={() => send('CONFIRM')}>
              <Check className="h-4 w-4" /> {tx("Xác nhận tham gia")}
            </Button>
          )}
          <Button size="sm" variant="outline" disabled={sending != null} onClick={() => setAsking(true)}>
            <CalendarClock className="h-4 w-4" /> {tx("Xin đổi lịch")}
          </Button>
        </>
      )}
    </InterviewCard>
  );
}
