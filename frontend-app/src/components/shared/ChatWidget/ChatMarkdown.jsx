import React from 'react';
import { Link } from 'react-router-dom';

// Đường dẫn nội bộ chatbot được phép biến thành link: /jobs, /candidate/cv-manager, /jobs/12...
const PATH_RE = /(\/(?:jobs|companies|pricing|candidate|employer|auth)(?:\/[\w-]+)*)/;

/**
 * Tách một dòng thành các đoạn: chữ thường, **đậm**, và đường dẫn nội bộ.
 * Trả về [{ type: 'text' | 'bold' | 'link', value }]. Hàm thuần để test.
 */
export function tokenizeInline(line) {
  const tokens = [];
  const boldParts = line.split(/\*\*(.+?)\*\*/g);
  boldParts.forEach((part, i) => {
    if (!part) return;
    if (i % 2 === 1) {
      tokens.push({ type: 'bold', value: part });
      return;
    }
    part.split(PATH_RE).forEach((piece, j) => {
      if (!piece) return;
      tokens.push({ type: j % 2 === 1 ? 'link' : 'text', value: piece });
    });
  });
  return tokens;
}

/** Gom các dòng thành đoạn văn và danh sách gạch đầu dòng / đánh số. */
export function toBlocks(text) {
  const blocks = [];
  for (const raw of (text || '').split('\n')) {
    const line = raw.trimEnd();
    const bullet = line.match(/^\s*[-*•]\s+(.*)$/);
    const numbered = line.match(/^\s*\d+[.)]\s+(.*)$/);
    if (bullet || numbered) {
      const kind = bullet ? 'ul' : 'ol';
      const last = blocks[blocks.length - 1];
      const item = (bullet || numbered)[1];
      if (last && last.type === kind) last.items.push(item);
      else blocks.push({ type: kind, items: [item] });
    } else if (line.trim() === '') {
      blocks.push({ type: 'gap' });
    } else {
      blocks.push({ type: 'p', text: line.replace(/^#+\s*/, '') });
    }
  }
  return blocks.filter((b, i, arr) => b.type !== 'gap' || (i > 0 && i < arr.length - 1 && arr[i - 1].type !== 'gap'));
}

function Inline({ text, onNavigate }) {
  return tokenizeInline(text).map((t, i) => {
    if (t.type === 'bold') return <strong key={i} className="font-semibold">{t.value}</strong>;
    if (t.type === 'link') {
      return (
        <Link key={i} to={t.value} onClick={onNavigate} className="font-medium text-brand-600 underline underline-offset-2 hover:text-brand-700">
          {t.value}
        </Link>
      );
    }
    return <React.Fragment key={i}>{t.value}</React.Fragment>;
  });
}

/** Hiển thị câu trả lời của chatbot: chỉ tạo phần tử React, không chèn HTML. */
export default function ChatMarkdown({ text, onNavigate }) {
  return (
    <div className="space-y-1.5 break-words">
      {toBlocks(text).map((b, i) => {
        if (b.type === 'gap') return <div key={i} className="h-1" />;
        if (b.type === 'p') return <p key={i}><Inline text={b.text} onNavigate={onNavigate} /></p>;
        const List = b.type === 'ul' ? 'ul' : 'ol';
        return (
          <List key={i} className={`${b.type === 'ul' ? 'list-disc' : 'list-decimal'} space-y-1 pl-5`}>
            {b.items.map((item, j) => <li key={j}><Inline text={item} onNavigate={onNavigate} /></li>)}
          </List>
        );
      })}
    </div>
  );
}
