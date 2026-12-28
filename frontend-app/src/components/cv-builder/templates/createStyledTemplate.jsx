// src/components/cv-builder/templates/createStyledTemplate.jsx
import React from 'react';
import { ArrowUp, ArrowDown, MoveLeft, MoveRight, Plus, Trash2 } from 'lucide-react';
import EditableTimelineList from '../shared/EditableTimelineList';
import EditableRowList from '../shared/EditableRowList';
import EditableTagList from '../shared/EditableTagList';
import EditableParagraphList from '../shared/EditableParagraphList';
import EditableAvatar from '../shared/EditableAvatar';
import {
  commonEditableClass,
  handleHTMLBlur,
  adaptDataForList,
  revertDataFromList,
  getGridClasses,
  TemplateContext,
  useTemplateContext,
} from './cvTemplateCore';
import { tx } from "@/i18n";
import { sanitizeCvHtml } from "../shared/safeText";

/**
 * Tạo một mẫu CV từ "kiểu dáng" (style), dùng chung toàn bộ phần chỉnh sửa với các mẫu có sẵn:
 * danh sách sửa trực tiếp (EditableRowList / TimelineList / TagList / ParagraphList), đổi kiểu hiển thị
 * từng mục qua settings.sectionLayouts, bố cục hàng / cột theo layout.activeRows (tab "Bố cục"),
 * ngắt trang theo .cv-section. Mẫu mới chỉ cần khai báo config (giống SIMPLE_TEMPLATE_CONFIG) + style.
 *
 * style:
 *   fontFallback      'sans-serif' | 'serif'
 *   headerBand        true: hàng 1 cột đầu tiên được tô nền màu chính, chữ trắng
 *   headerAlign       'left' | 'center'  (tên, chức danh, danh thiếp)
 *   nameClass         class Tailwind cho họ tên
 *   contactLayout     'inline' (1 dòng, ngăn cách bằng dấu chấm) | 'stacked' (mỗi mục 1 dòng nhãn + giá trị)
 *   sectionTitle      'bar' (vạch màu bên trái) | 'caps' (chữ nhỏ xám giãn cách + kẻ mảnh) | 'ornament' (chữ + đường kẻ kéo dài)
 *   sideColumn        null | 'tint' (cột trái nền nhạt theo màu chính) | 'divider' (đường kẻ giữa 2 cột)
 *   listLayouts       kiểu hiển thị mặc định cho từng mục, vd { skills: 'tags', experience: 'timeline' }
 */

// ─── màu ─────────────────────────────────────────────────────────────────────
const hexToRgb = (hex) => {
  const m = /^#?([a-f\d]{2})([a-f\d]{2})([a-f\d]{2})$/i.exec(hex || '');
  return m ? [parseInt(m[1], 16), parseInt(m[2], 16), parseInt(m[3], 16)] : [17, 24, 39];
};
export const withAlpha = (hex, alpha) => `rgba(${hexToRgb(hex).join(', ')}, ${alpha})`;

const FONT_SIZES = { small: '10px', medium: '13px', large: '16px', xlarge: '20px' };

const EMPTY_ITEM = { date: '', title: '', subtitle: '', description: '' };

const contactEditableClass =
  'outline-none focus:bg-blue-50 focus:ring-1 focus:ring-blue-300 rounded px-1 transition-all ' +
  'empty:before:content-[attr(data-placeholder)] empty:before:text-gray-400 empty:before:pointer-events-none ' +
  'empty:before:block cursor-text min-w-[20px] inline-block';

const sectionWrapClass = 'mb-3 flow-root cursor-pointer transition-all duration-200';
const highlightStyle = (isHighlighted, color) => ({
  outline: `2px dashed ${isHighlighted ? color : 'transparent'}`,
  outlineOffset: '4px',
  backgroundColor: isHighlighted ? withAlpha(color, 0.04) : 'transparent',
  borderRadius: '4px',
  padding: '2px', // cố định để bật/tắt viền không làm nhảy layout
});

const renderDynamicList = (layoutType, props) => {
  switch (layoutType) {
    case 'row': return <EditableRowList {...props} />;
    case 'tags': return <EditableTagList {...props} />;
    case 'paragraph': return <EditableParagraphList {...props} />;
    case 'timeline': default: return <EditableTimelineList {...props} />;
  }
};

// ─── danh thiếp ──────────────────────────────────────────────────────────────
const ContactList = ({ items, sectionId, primaryColor, onUpdateItems, layout, align, onBand }) => {
  const config = useTemplateContext();
  const valueColor = onBand ? '#ffffff' : '#1f2937';
  const labelColor = onBand ? 'rgba(255,255,255,0.75)' : '#6b7280';

  const update = (next) => onUpdateItems(sectionId, next);
  const change = (index, field, value) => update(items.map((it, i) => (i === index ? { ...it, [field]: value } : it)));
  const move = (index, delta) => {
    const target = index + delta;
    if (target < 0 || target >= items.length) return;
    const next = [...items];
    [next[index], next[target]] = [next[target], next[index]];
    update(next);
  };
  const add = (index) => {
    const next = [...items];
    next.splice(index + 1, 0, { label: '', value: '', placeholder: config.placeholders.contactInfo.value });
    update(next);
  };
  const remove = (index) => update(items.filter((_, i) => i !== index));

  const stacked = layout === 'stacked';
  const PrevIcon = stacked ? ArrowUp : MoveLeft;
  const NextIcon = stacked ? ArrowDown : MoveRight;

  const toolbar = (index) => (
    <div
      className="absolute left-1/2 -translate-x-1/2 -top-7 flex gap-0.5 bg-white shadow-lg border border-gray-200 rounded-md z-20 opacity-0 invisible group-hover/item:opacity-100 group-hover/item:visible transition-all"
      contentEditable="false"
    >
      <button onClick={() => move(index, -1)} disabled={index === 0} className="p-1 hover:bg-gray-100 rounded text-gray-600 disabled:opacity-30" title={tx("Lên / sang trái")}><PrevIcon size={12} /></button>
      <button onClick={() => move(index, 1)} disabled={index === items.length - 1} className="p-1 hover:bg-gray-100 rounded text-gray-600 disabled:opacity-30" title={tx("Xuống / sang phải")}><NextIcon size={12} /></button>
      <button onClick={() => add(index)} className="p-1 hover:bg-gray-100 rounded" style={{ color: primaryColor }} title={tx("Thêm mục")}><Plus size={12} /></button>
      <button onClick={() => remove(index)} className="p-1 hover:bg-red-50 rounded text-red-500" title={tx("Xóa")}><Trash2 size={12} /></button>
    </div>
  );

  const label = (item, index, extraClass) => (
    <span
      contentEditable suppressContentEditableWarning
      onBlur={(e) => handleHTMLBlur(e, 'label', (f, v) => change(index, f, v))}
      className={`${extraClass} ${contactEditableClass}`}
      style={{ color: labelColor }}
      data-placeholder={config.placeholders.contactInfo.title}
      dangerouslySetInnerHTML={{ __html: sanitizeCvHtml(item.label) }}
    />
  );
  const value = (item, index) => (
    <span
      contentEditable suppressContentEditableWarning
      onBlur={(e) => handleHTMLBlur(e, 'value', (f, v) => change(index, f, v))}
      className={`text-[0.95em] ${contactEditableClass}`}
      style={{ color: valueColor }}
      data-placeholder={item.placeholder || config.placeholders.contactInfo.value}
      dangerouslySetInnerHTML={{ __html: sanitizeCvHtml(item.value) }}
    />
  );

  if (stacked) {
    return (
      <div className="w-full space-y-1.5">
        {items.map((item, index) => (
          <div key={index} data-cv-contact="" className="relative group/item flex flex-col">
            {toolbar(index)}
            {label(item, index, 'text-[0.72em] uppercase tracking-wider font-semibold')}
            {value(item, index)}
          </div>
        ))}
      </div>
    );
  }

  return (
    <div className={`w-full flex flex-wrap items-baseline gap-x-2 gap-y-1 ${align === 'center' ? 'justify-center' : 'justify-start'}`}>
      {items.map((item, index) => (
        <React.Fragment key={index}>
          <div data-cv-contact="" className="relative inline-flex items-baseline group/item">
            {toolbar(index)}
            {label(item, index, 'text-[0.8em] mr-1')}
            {value(item, index)}
          </div>
          {index < items.length - 1 && <span data-cv-contact-separator="" className="select-none" style={{ color: labelColor }}>·</span>}
        </React.Fragment>
      ))}
    </div>
  );
};

// ─── tiêu đề mục ─────────────────────────────────────────────────────────────
const SectionTitle = ({ titleStyle, sectionId, sectionTitle, allSectionTitles, primaryColor, onUpdateSectionData, titleOverride, onTitleBlur }) => {
  const config = useTemplateContext();
  const defaultTitle = config.placeholders.sections[sectionId.split('_')[0]] || 'TIÊU ĐỀ';
  const html = titleOverride ?? sectionTitle ?? defaultTitle;
  const onBlur = onTitleBlur
    || ((e) => handleHTMLBlur(e, sectionId, (f, v) => onUpdateSectionData('sectionTitles', { ...allSectionTitles, [f]: v })));

  const heading = (className, style) => (
    <h3
      contentEditable suppressContentEditableWarning
      onBlur={onBlur}
      className={`${className} ${commonEditableClass}`}
      style={style}
      data-placeholder={defaultTitle}
      dangerouslySetInnerHTML={{ __html: sanitizeCvHtml(html) }}
    />
  );

  if (titleStyle === 'bar') {
    return (
      <div className="mb-2 pl-2.5" style={{ borderLeft: `4px solid ${primaryColor}` }}>
        {heading('font-bold text-[1.05em] uppercase tracking-wide', { color: primaryColor })}
      </div>
    );
  }
  if (titleStyle === 'ornament') {
    return (
      <div className="flex items-center gap-3 mb-2">
        {heading('font-semibold text-[1.1em] tracking-[0.06em] whitespace-nowrap', { color: primaryColor, fontVariant: 'small-caps' })}
        <span className="flex-1 h-px" style={{ backgroundColor: withAlpha(primaryColor, 0.45) }} />
      </div>
    );
  }
  // 'caps'
  return (
    <div className="mb-2 pb-1 border-b" style={{ borderColor: '#e5e7eb' }}>
      {heading('font-semibold text-[0.8em] uppercase tracking-[0.22em]', { color: '#6b7280' })}
    </div>
  );
};

// ─── factory ─────────────────────────────────────────────────────────────────
export function createStyledTemplate(config, style) {
  const listLayouts = style.listLayouts || {};

  const listSection = (dataType, fallback = 'row') => (props) => (
    <div style={highlightStyle(props.isHighlighted, props.primaryColor)} className={sectionWrapClass}>
      <SectionTitle {...props} titleStyle={style.sectionTitle} />
      {renderDynamicList(props.settings?.sectionLayouts?.[props.sectionId] || listLayouts[dataType] || fallback, {
        items: adaptDataForList(props.data, dataType),
        sectionId: props.sectionId,
        primaryColor: props.primaryColor,
        emptyItemTemplate: EMPTY_ITEM,
        onUpdateItems: (id, updated) => props.onUpdateSectionData(id, revertDataFromList(updated, dataType)),
      })}
    </div>
  );

  const SECTION_RENDERER = {
    avatar: (props) => (
      <EditableAvatar
        {...props}
        borderColor={props.variant === 'band' ? '#ffffff' : withAlpha(props.primaryColor, 0.35)}
        align={style.headerAlign === 'left' && props.variant !== 'side' ? 'left' : 'center'}
      />
    ),

    personalInfo: ({ data, primaryColor, sectionId, onUpdateSectionData, isHighlighted, variant }) => {
      const cfg = useTemplateContext();
      const onBand = variant === 'band';
      const center = style.headerAlign === 'center' || variant === 'side';
      return (
        <div style={highlightStyle(isHighlighted, onBand ? '#ffffff' : primaryColor)} className={`${sectionWrapClass} ${center ? 'text-center' : ''}`}>
          <h1
            contentEditable suppressContentEditableWarning
            onBlur={(e) => handleHTMLBlur(e, 'fullName', (f, v) => onUpdateSectionData(sectionId, { ...data, [f]: v }))}
            className={`${style.nameClass} ${commonEditableClass}`}
            style={{ color: onBand ? '#ffffff' : (style.nameColor === 'primary' ? primaryColor : '#111827') }}
            data-placeholder={cfg.placeholders.personalInfo.fullName}
            dangerouslySetInnerHTML={{ __html: sanitizeCvHtml(data?.fullName || '') }}
          />
          <br />
          <h2
            contentEditable suppressContentEditableWarning
            onBlur={(e) => handleHTMLBlur(e, 'jobTitle', (f, v) => onUpdateSectionData(sectionId, { ...data, [f]: v }))}
            className={`${style.jobTitleClass} mt-1 ${commonEditableClass}`}
            style={{ color: onBand ? 'rgba(255,255,255,0.85)' : (style.jobTitleColor === 'primary' ? primaryColor : '#6b7280') }}
            data-placeholder={cfg.placeholders.personalInfo.jobTitle}
            dangerouslySetInnerHTML={{ __html: sanitizeCvHtml(data?.jobTitle || '') }}
          />
          {style.headerRule && !onBand && variant !== 'side' && (
            <div className="mt-3 mx-auto w-24 border-t-2" style={{ borderColor: primaryColor }} />
          )}
        </div>
      );
    },

    contactInfo: ({ data, primaryColor, sectionId, onUpdateSectionData, isHighlighted, variant, ...rest }) => {
      const onBand = variant === 'band';
      // Trong cột bên cạnh thì xếp dọc cho gọn, ở đầu trang thì theo style
      const layout = variant === 'side' ? 'stacked' : style.contactLayout;
      return (
        <div style={highlightStyle(isHighlighted, onBand ? '#ffffff' : primaryColor)} className={sectionWrapClass}>
          {/* Ở cột bên cạnh, danh thiếp cần tiêu đề như các mục khác (placeholders.sections.contactInfo) */}
          {variant === 'side' && (
            <SectionTitle titleStyle={style.sectionTitle} sectionId={sectionId} primaryColor={primaryColor}
              onUpdateSectionData={onUpdateSectionData} {...rest} />
          )}
          <ContactList
            items={Array.isArray(data) ? data : []}
            sectionId={sectionId}
            primaryColor={primaryColor}
            onUpdateItems={onUpdateSectionData}
            layout={layout}
            align={style.headerAlign}
            onBand={onBand}
          />
        </div>
      );
    },

    objective: (props) => (
      <div style={highlightStyle(props.isHighlighted, props.primaryColor)} className={sectionWrapClass}>
        <SectionTitle {...props} titleStyle={style.sectionTitle} />
        {renderDynamicList(props.settings?.sectionLayouts?.[props.sectionId] || 'paragraph', {
          items: Array.isArray(props.data) ? props.data : props.data ? [{ description: props.data }] : [],
          sectionId: props.sectionId,
          primaryColor: props.primaryColor,
          emptyItemTemplate: { description: '' },
          onUpdateItems: (id, updated) => props.onUpdateSectionData(id, updated),
        })}
      </div>
    ),

    customSectionRenderer: ({ data, primaryColor, sectionId, onUpdateSectionData, isHighlighted }) => (
      <div style={highlightStyle(isHighlighted, primaryColor)} className={sectionWrapClass}>
        <SectionTitle
          titleStyle={style.sectionTitle}
          sectionId={sectionId}
          primaryColor={primaryColor}
          titleOverride={data?.title || config.placeholders.sections.customSection}
          onTitleBlur={(e) => handleHTMLBlur(e, 'title', (f, v) => onUpdateSectionData(sectionId, { ...data, [f]: v }))}
        />
        <div
          contentEditable suppressContentEditableWarning
          onBlur={(e) => handleHTMLBlur(e, 'content', (f, v) => onUpdateSectionData(sectionId, { ...data, [f]: v }))}
          className={`text-[1em] text-gray-700 leading-relaxed whitespace-pre-wrap min-h-[40px] w-full ${commonEditableClass}`}
          data-placeholder={tx("Nội dung thông tin thêm...")}
          dangerouslySetInnerHTML={{ __html: sanitizeCvHtml(data?.content || '') }}
        />
      </div>
    ),

    experience: listSection('experience'),
    education: listSection('education'),
    activities: listSection('activities'),
    projects: listSection('projects'),
    certifications: listSection('certifications'),
    awards: listSection('awards'),
    references: listSection('references'),
    skills: listSection('skills'),
    hobbies: listSection('hobbies'),
  };

  const StyledTemplate = ({ cvData, selectedSection, onSectionClick, onUpdateSectionData }) => {
    const { layout, data, settings } = cvData;
    const primaryColor = settings.primaryColor || config.defaultSettings.primaryColor;

    const renderItems = (itemIds, variant) => itemIds.map((itemId) => {
      const isCustom = itemId.startsWith('customSection_');
      const SectionComponent = isCustom ? SECTION_RENDERER.customSectionRenderer : SECTION_RENDERER[itemId];
      if (!SectionComponent) return null;
      return (
        <div
          key={itemId}
          onClick={(e) => { e.stopPropagation(); onSectionClick?.(itemId); }}
          className="transition-all cv-section flow-root"
        >
          <SectionComponent
            data={data[itemId]}
            sectionTitle={data.sectionTitles?.[itemId]}
            allSectionTitles={data.sectionTitles || {}}
            primaryColor={primaryColor}
            settings={settings}
            isHighlighted={selectedSection === itemId}
            sectionId={itemId}
            onUpdateSectionData={onUpdateSectionData}
            variant={variant}
          />
        </div>
      );
    });

    return (
      <TemplateContext.Provider value={config}>
        <div
          className="bg-white mx-auto box-border pb-6"
          style={{
            fontFamily: `${settings.font}, ${style.fontFallback || 'sans-serif'}`,
            fontSize: FONT_SIZES[settings.fontSize] || '13px',
            color: '#1f2937',
          }}
        >
          {layout.activeRows.map((row, index) => {
            const singleColumn = row.ratio === '10-0' || row.ratio === '100-0';
            const { left, right } = getGridClasses(row.ratio);

            // Dải màu đầu trang: chỉ áp cho hàng 1 cột đầu tiên
            if (style.headerBand && index === 0 && singleColumn) {
              return (
                <div key={row.id} className="px-10 py-7 mb-4" style={{ backgroundColor: primaryColor }}>
                  {renderItems(row.leftItems, 'band')}
                </div>
              );
            }

            const firstRowPad = index === 0 ? 'pt-9' : 'pt-3';
            if (singleColumn) {
              return (
                <div key={row.id} className={`px-10 ${firstRowPad}`}>
                  {renderItems(row.leftItems, 'main')}
                </div>
              );
            }

            const tint = style.sideColumn === 'tint';
            const divider = style.sideColumn === 'divider';
            return (
              <div key={row.id} className={`grid grid-cols-10 items-stretch ${tint ? '' : 'px-6'}`}>
                <div
                  className={`${left} ${tint ? `pl-8 pr-5 ${firstRowPad} pb-4` : `px-4 ${firstRowPad}`}`}
                  style={tint ? { backgroundColor: withAlpha(primaryColor, 0.07) } : undefined}
                >
                  {renderItems(row.leftItems, 'side')}
                </div>
                <div
                  className={`${right} ${tint ? `pl-6 pr-8 ${firstRowPad}` : `px-5 ${firstRowPad}`}`}
                  style={divider ? { borderLeft: `1px solid ${withAlpha(primaryColor, 0.3)}` } : undefined}
                >
                  {renderItems(row.rightItems, 'main')}
                </div>
              </div>
            );
          })}
        </div>
      </TemplateContext.Provider>
    );
  };

  StyledTemplate.displayName = `StyledTemplate(${config.id})`;
  return StyledTemplate;
}

export default createStyledTemplate;
