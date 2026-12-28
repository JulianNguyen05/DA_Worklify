import React from 'react';
import { Link } from 'react-router-dom';

// Chuỗi có dạng đường dẫn nội bộ: /jobs, /candidate/cv-manager, /jobs/12...
const PATH_RE = /(\/(?:jobs|companies|pricing|candidate|employer|auth)(?:\/[\w-]+)*)/;
// Link markdown [chữ](/đường-dẫn) mà LLM đôi khi viết ra
const MD_LINK_RE = /\[([^\]\n]+)\]\((\/[^)\s]*)\)/g;

// Các route có thật trong router/index.jsx mà chatbot được phép dẫn tới (khớp nguyên chuỗi).
// LLM có thể bịa đường dẫn (/employer/ai-ranking, /jobs/ten-tin...): không khớp thì chỉ hiện chữ.
const KNOWN_ROUTES = [
  /^\/jobs$/, /^\/jobs\/\d+$/, /^\/companies$/, /^\/companies\/\d+$/, /^\/pricing$/,
  /^\/auth\/(?:login|register|forgot-password)$/,
  /^\/candidate\/(?:dashboard|cv-manager|cv-templates|cv-builder|applications|calendar|skill-map|saved-jobs|profile|settings|plan)$/,
  /^\/employer\/(?:dashboard|profile|jobs|jobs\/create|applications|calendar|candidates\/search|settings|plan)$/,
];

export function isKnownRoute(path) {
  return KNOWN_ROUTES.some((re) => re.test(path));
}

function pushPaths(tokens, text) {
  text.split(PATH_RE).forEach((piece, j) => {
    if (!piece) return;
    const isLink = j % 2 === 1 && isKnownRoute(piece);
    const prev = tokens[tokens.length - 1];
    if (!isLink && prev?.type === 'text') prev.value += piece;
    else tokens.push({ type: isLink ? 'link' : 'text', value: piece });
  });
}

/**
 * Tách một dòng thành các đoạn: chữ thường, **đậm**, và đường dẫn nội bộ có thật.
 * Trả về [{ type: 'text' | 'bold' | 'link', value, label? }]. Hàm thuần để test.
 */
export function tokenizeInline(line) {
  const tokens = [];
  const boldParts = line.split(/\*\*(.+?)\*\*/g);
  boldParts.forEach((part, i) => {
    if (!part) return;
    if (i % 2 === 1) {
      tokens.push({ type: 'bold', value: part.replace(MD_LINK_RE, '$1') });
      return;
    }
    let last = 0;
    for (const m of part.matchAll(MD_LINK_RE)) {
      pushPaths(tokens, part.slice(last, m.index));
      if (isKnownRoute(m[2])) tokens.push({ type: 'link', value: m[2], label: m[1] });
      else pushPaths(tokens, m[1]);
      last = m.index + m[0].length;
    }
    pushPaths(tokens, part.slice(last));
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
          {t.label || t.value}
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
