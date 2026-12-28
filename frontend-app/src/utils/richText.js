import DOMPurify from 'dompurify';

/** HTML mô tả / yêu cầu của tin (RichTextEditor, TipTap StarterKit), chỉ giữ các thẻ cơ bản. */
export const richTextHtml = (html) => ({
  __html: DOMPurify.sanitize(html || '', { ALLOWED_TAGS: ['p', 'br', 'strong', 'em', 'ul', 'ol', 'li'] }),
});
