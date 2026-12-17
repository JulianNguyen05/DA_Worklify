// src/components/candidate-profile/view/ProfileEditor.jsx
// Chế độ "Chỉnh sửa hồ sơ": cùng bố cục với ProfileView (đầu trang + 2 cột), mỗi mục nhập trực tiếp.
// - Đầu trang (ảnh, thông tin cá nhân, giới thiệu, liên kết) và thẻ hoàn thiện hồ sơ cố định.
// - Các mục trong cột chính / cột phụ kéo thả để đổi thứ tự trong cột đó, có nút ẩn/hiện.
// Thứ tự lưu qua API reorder (position tuyến tính: đầu trang → cột chính → cột phụ).
import React, { useMemo } from 'react';
import {
  DndContext, closestCenter, KeyboardSensor, PointerSensor, useSensor, useSensors,
} from '@dnd-kit/core';
import {
  SortableContext, arrayMove, sortableKeyboardCoordinates, useSortable, verticalListSortingStrategy,
} from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { GripVertical, Eye, EyeOff } from 'lucide-react';
import { BLOCK_META, BLOCK_ICON } from '../shared/blockConfig';
import InlineEntryList from '../shared/InlineEntryList';
import InlineReferenceEntryList from '../shared/InlineReferenceEntryList';
import InlinePersonalInfoCard from '../shared/InlinePersonalInfoCard';
import InlineSocialLinksCard from '../shared/InlineSocialLinksCard';
import InlineAvatarCard from '../shared/InlineAvatarCard';
import { MAIN_BLOCKS, SIDE_BLOCKS, COMPLETENESS_CHECKS, CompletenessCard } from './ProfileView';
import { tx } from '@/i18n';

const HEADER_BLOCKS = ['PERSONAL_INFO', 'AVATAR', 'SOCIAL_LINKS'];
const REFERENCE_BLOCKS = ['SKILL', 'LANGUAGE'];

function VisibilityToggle({ blockType, visible, onToggle }) {
  return (
    <button
      type="button"
      onClick={() => onToggle(blockType, !visible)}
      className="flex items-center gap-1 rounded-md px-2 py-1 text-xs font-medium text-slate-500 transition-colors hover:bg-slate-100 hover:text-brand-700"
      title={visible ? tx('Ẩn mục này khi người khác xem hồ sơ') : tx('Hiện mục này khi người khác xem hồ sơ')}
    >
      {visible ? <Eye className="h-3.5 w-3.5" /> : <EyeOff className="h-3.5 w-3.5" />}
      {visible ? tx('Đang hiện') : tx('Đang ẩn')}
    </button>
  );
}

function SortableSection({ blockType, visible, count, onToggleVisibility, children }) {
  const {
    attributes, listeners, setNodeRef, setActivatorNodeRef, transform, transition, isDragging,
  } = useSortable({ id: blockType });
  const Icon = BLOCK_ICON[blockType];
  return (
    <section
      ref={setNodeRef}
      style={{ transform: CSS.Transform.toString(transform), transition }}
      className={`card p-5 sm:p-6 ${isDragging ? 'relative z-10 shadow-lg ring-2 ring-brand-400' : ''}`}
    >
      <div className="flex items-center gap-2">
        <button
          type="button"
          ref={setActivatorNodeRef}
          {...attributes}
          {...listeners}
          className="-ml-2 flex h-8 w-6 cursor-grab touch-none items-center justify-center rounded text-slate-400 hover:bg-slate-100 hover:text-brand-600 active:cursor-grabbing"
          title={tx('Kéo để đổi vị trí')}
          aria-label={tx('Kéo để đổi vị trí')}
        >
          <GripVertical className="h-4 w-4" />
        </button>
        <h2 className={`flex flex-1 items-center gap-2.5 text-base font-semibold ${visible ? 'text-slate-900' : 'text-slate-400'}`}>
          {Icon && (
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-brand-50 text-brand-600">
              <Icon className="h-4 w-4" />
            </span>
          )}
          {BLOCK_META[blockType]?.label}
          {count > 0 && <span className="text-sm font-normal text-slate-400">· {count}</span>}
        </h2>
        <VisibilityToggle blockType={blockType} visible={visible} onToggle={onToggleVisibility} />
      </div>
      <div className={`mt-4 ${visible ? '' : 'opacity-60'}`}>{children}</div>
    </section>
  );
}

function SortableColumn({ items, onDragEnd, renderItem }) {
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 4 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  );
  return (
    <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={onDragEnd}>
      <SortableContext items={items} strategy={verticalListSortingStrategy}>
        {items.map(renderItem)}
      </SortableContext>
    </DndContext>
  );
}

/**
 * @param {object}   profileData
 * @param {Array}    layout              [{ blockType, position, visible }] đã sắp theo position
 * @param {number}   userId
 * @param {Function} onReorder           (newLayout) => void
 * @param {Function} onToggleVisibility  (blockType, nextVisible) => void
 * @param {Function} onSaved             tải lại hồ sơ sau khi một ô được lưu
 * @param {Function} onToast
 */
export default function ProfileEditor({
  profileData, layout, userId, onReorder, onToggleVisibility, onSaved, onToast,
}) {
  const profile = profileData?.profile || {};
  const byType = useMemo(() => {
    const map = {};
    (layout || []).forEach((l) => { map[l.blockType] = l; });
    return map;
  }, [layout]);
  const sortByPosition = (types) => [...types].sort((a, b) => (byType[a]?.position ?? 99) - (byType[b]?.position ?? 99));
  const mainOrder = sortByPosition(MAIN_BLOCKS);
  const sideOrder = sortByPosition(SIDE_BLOCKS);
  const isVisible = (type) => byType[type]?.visible !== false;
  const itemsOf = (type) => profileData?.[BLOCK_META[type]?.dataKey] || [];

  const saveOrder = (nextMain, nextSide) => {
    const sequence = [...sortByPosition(HEADER_BLOCKS), ...nextMain, ...nextSide];
    const next = sequence.filter((t) => byType[t]).map((t, i) => ({ ...byType[t], position: i }));
    // Giữ lại mục lạ (nếu backend có thêm loại mới) ở cuối
    (layout || []).forEach((l) => {
      if (!sequence.includes(l.blockType)) next.push({ ...l, position: next.length });
    });
    onReorder(next);
  };

  const handleDragEnd = (column) => ({ active, over }) => {
    if (!over || active.id === over.id) return;
    const list = column === 'main' ? mainOrder : sideOrder;
    const moved = arrayMove(list, list.indexOf(active.id), list.indexOf(over.id));
    if (column === 'main') saveOrder(moved, sideOrder);
    else saveOrder(mainOrder, moved);
  };

  const renderSection = (type) => (
    <SortableSection
      key={type}
      blockType={type}
      visible={isVisible(type)}
      count={itemsOf(type).length}
      onToggleVisibility={onToggleVisibility}
    >
      {REFERENCE_BLOCKS.includes(type) ? (
        <InlineReferenceEntryList blockType={type} userId={userId} items={itemsOf(type)} onSaved={onSaved} onToast={onToast} />
      ) : (
        <InlineEntryList blockType={type} userId={userId} items={itemsOf(type)} onSaved={onSaved} onToast={onToast} />
      )}
    </SortableSection>
  );

  const checks = COMPLETENESS_CHECKS.map((c) => ({ ...c, ok: c.done(profileData || {}) }));

  return (
    <div className="mx-auto w-full max-w-6xl space-y-5 p-3 sm:p-6">
      <p className="rounded-lg border border-brand-200 bg-brand-50 px-4 py-2.5 text-sm text-brand-800">
        {tx('Sửa trực tiếp trong từng ô, nội dung tự lưu khi bạn rời ô. Kéo biểu tượng ⋮⋮ để đổi thứ tự các mục trong cùng một cột.')}
      </p>

      {/* ── Đầu trang: cố định, không kéo thả ───────────────── */}
      <section className="card overflow-hidden">
        <div className="theme-light h-16 bg-gradient-to-r from-brand-600 via-brand-500 to-accent-500" />
        <div className="grid gap-6 px-5 pb-6 pt-5 sm:px-8 md:grid-cols-[140px_minmax(0,1fr)]">
          <div>
            <div className="mb-2 flex items-center justify-between gap-2">
              <span className="text-xs font-medium text-slate-500">{tx('Ảnh đại diện')}</span>
            </div>
            <div className="h-[140px] w-[140px]">
              <InlineAvatarCard userId={userId} avatarUrl={profile.avatarUrl} onSaved={onSaved} onToast={onToast} />
            </div>
            <div className="mt-1">
              <VisibilityToggle blockType="AVATAR" visible={isVisible('AVATAR')} onToggle={onToggleVisibility} />
            </div>
          </div>
          <div className="min-w-0 space-y-5">
            <div>
              <div className="mb-2 flex items-center justify-between gap-2">
                <span className="text-xs font-medium text-slate-500">{tx('Thông tin cá nhân và giới thiệu')}</span>
                <VisibilityToggle blockType="PERSONAL_INFO" visible={isVisible('PERSONAL_INFO')} onToggle={onToggleVisibility} />
              </div>
              <div className="rounded-xl border border-dashed border-slate-300 p-4">
                <InlinePersonalInfoCard userId={userId} profile={profileData?.profile} onSaved={onSaved} onToast={onToast} />
              </div>
            </div>
            <div>
              <div className="mb-2 flex items-center justify-between gap-2">
                <span className="text-xs font-medium text-slate-500">{tx('Liên kết mạng xã hội')}</span>
                <VisibilityToggle blockType="SOCIAL_LINKS" visible={isVisible('SOCIAL_LINKS')} onToggle={onToggleVisibility} />
              </div>
              <div className="rounded-xl border border-dashed border-slate-300 p-4">
                <InlineSocialLinksCard userId={userId} profile={profileData?.profile} onSaved={onSaved} onToast={onToast} />
              </div>
            </div>
          </div>
        </div>
      </section>

      <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_340px]">
        <div className="min-w-0 space-y-5">
          <SortableColumn items={mainOrder} onDragEnd={handleDragEnd('main')} renderItem={renderSection} />
        </div>
        <aside className="space-y-5">
          <CompletenessCard checks={checks} />
          <SortableColumn items={sideOrder} onDragEnd={handleDragEnd('side')} renderItem={renderSection} />
        </aside>
      </div>
    </div>
  );
}
