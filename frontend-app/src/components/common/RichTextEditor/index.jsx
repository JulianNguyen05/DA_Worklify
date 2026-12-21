// src/components/common/RichTextEditor/index.jsx
import React, { useEffect } from 'react';
import { useEditor, EditorContent } from '@tiptap/react';
import StarterKit from '@tiptap/starter-kit';
import Placeholder from '@tiptap/extension-placeholder';
import { Bold, Italic, List, ListOrdered, Undo, Redo } from 'lucide-react';
import { tx } from "@/i18n";

/**
 * Rich text editor theo token màu chung (sáng/tối)
 * (khớp inputClassName trong JobCreatePage/JobEditPage).
 * onChange bắn ra { target: { name, value } } để tương thích 1:1
 * với handleChange(e) đang dùng trong 2 trang này — không cần sửa logic form.
 *
 * @param {string} label
 * @param {string} name
 * @param {string} value        - HTML string
 * @param {Function} onChange   - nhận (e) với e.target.name/value
 * @param {string} [placeholder]
 * @param {boolean} [required]
 * @param {string} [error]
 */
const ToolbarButton = ({ onClick, isActive, disabled, children, title }) => (
  <button
    type="button"
    onClick={onClick}
    disabled={disabled}
    title={title}
    className={[
      'p-2 rounded-lg transition-colors',
      isActive ? 'bg-brand-100 text-brand-700' : 'text-slate-500 hover:bg-slate-200/70',
      disabled ? 'opacity-30 cursor-not-allowed' : '',
    ].join(' ')}
  >
    {children}
  </button>
);

const RichTextEditor = ({
  label, name, value, onChange, placeholder = '', required = false, error,
}) => {
  const editor = useEditor({
    extensions: [
      StarterKit.configure({ heading: false }),
      Placeholder.configure({ placeholder }),
    ],
    content: value || '',
    onUpdate: ({ editor }) => {
      const html = editor.isEmpty ? '' : editor.getHTML();
      onChange({ target: { name, value: html } });
    },
    editorProps: {
      attributes: {
        class: 'prose prose-sm max-w-none min-h-[140px] px-4 py-3 focus:outline-none text-slate-800',
      },
    },
  });

  // Đồng bộ nếu value bị set từ ngoài vào (VD: fetch data ở JobEditPage)
  useEffect(() => {
    if (editor && value !== undefined && value !== editor.getHTML()) {
      editor.commands.setContent(value || '', false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [value, editor]);

  if (!editor) return null;

  return (
    <div className="flex flex-col gap-1.5">
      {label && (
        <label className="text-xs font-medium text-slate-500">
          {label} {required && <span className="text-rose-500">*</span>}
        </label>
      )}
      <div
        className={[
          'border rounded-lg bg-surface overflow-hidden transition-colors',
          'focus-within:border-brand-500 focus-within:ring-2 focus-within:ring-brand-500/20',
          error ? 'border-rose-400' : 'border-slate-200 hover:border-slate-300',
        ].join(' ')}
      >
        <div className="flex items-center gap-1 px-2 py-1.5 border-b border-slate-200 bg-slate-50">
          <ToolbarButton
            title={tx("In đậm")}
            isActive={editor.isActive('bold')}
            onClick={() => editor.chain().focus().toggleBold().run()}
          >
            <Bold size={15} />
          </ToolbarButton>
          <ToolbarButton
            title={tx("In nghiêng")}
            isActive={editor.isActive('italic')}
            onClick={() => editor.chain().focus().toggleItalic().run()}
          >
            <Italic size={15} />
          </ToolbarButton>
          <div className="w-px h-5 bg-slate-200 mx-1" />
          <ToolbarButton
            title={tx("Danh sách gạch đầu dòng")}
            isActive={editor.isActive('bulletList')}
            onClick={() => editor.chain().focus().toggleBulletList().run()}
          >
            <List size={15} />
          </ToolbarButton>
          <ToolbarButton
            title={tx("Danh sách đánh số")}
            isActive={editor.isActive('orderedList')}
            onClick={() => editor.chain().focus().toggleOrderedList().run()}
          >
            <ListOrdered size={15} />
          </ToolbarButton>
          <div className="w-px h-5 bg-slate-200 mx-1" />
          <ToolbarButton
            title={tx("Hoàn tác")}
            disabled={!editor.can().undo()}
            onClick={() => editor.chain().focus().undo().run()}
          >
            <Undo size={15} />
          </ToolbarButton>
          <ToolbarButton
            title={tx("Làm lại")}
            disabled={!editor.can().redo()}
            onClick={() => editor.chain().focus().redo().run()}
          >
            <Redo size={15} />
          </ToolbarButton>
        </div>
        <EditorContent editor={editor} />
      </div>
      {error && <p className="text-xs text-red-500 mt-0.5">{error}</p>}
    </div>
  );
};

export default RichTextEditor;