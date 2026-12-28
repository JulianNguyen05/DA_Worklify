import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  DndContext, DragOverlay, KeyboardSensor, MouseSensor, TouchSensor, pointerWithin, rectIntersection,
  useDraggable, useDroppable, useSensor, useSensors,
} from '@dnd-kit/core';
import { GripVertical, Loader2 } from 'lucide-react';
import Avatar from '@/components/common/Avatar';
import { MatchScoreBadge } from '@/components/shared/MatchScore';
import { InterviewStatusBadge } from '@/components/shared/InterviewCard';
import { APPLICATION_STATUS_LABEL, getNextStatuses } from '@/components/shared/applicationFlow';
import { formatDate } from '@/utils/formatDate';
import { cn } from '@/utils/cn';
import { tx } from '@/i18n';

/** Cột cuối gồm hai ô vì "có kết quả" là hai việc khác nhau: nhận hoặc từ chối. */
const COLUMNS = [
  { title: APPLICATION_STATUS_LABEL.PENDING, dot: 'bg-amber-500', lanes: ['PENDING'] },
  { title: APPLICATION_STATUS_LABEL.REVIEWED, dot: 'bg-sky-500', lanes: ['REVIEWED'] },
  { title: APPLICATION_STATUS_LABEL.INTERVIEW_SCHEDULED, dot: 'bg-violet-500', lanes: ['INTERVIEW_SCHEDULED'] },
  { title: tx("Kết quả"), dot: 'bg-emerald-500', lanes: ['ACCEPTED', 'REJECTED'] },
];

/**
 * Chuột / cảm ứng: chỉ nhận ô nằm ngay dưới con trỏ. Không dò ô gần nhất, vì thả vào bước không cho phép sẽ rơi sang ô
 * "Bị từ chối" bên cạnh. Bàn phím không có con trỏ nên so theo khung thẻ.
 */
export const hitLane = (args) => (args.pointerCoordinates ? pointerWithin(args) : rectIntersection(args));

const nameOf = (app) => app.candidateName || tx("Ứng viên ID: {{v0}}", { v0: app.candidateId });

function CardBody({ app, score, handle, busy }) {
  return (
    <>
      <div className="flex items-start gap-2.5">
        <Avatar name={nameOf(app)} size="sm" />
        <div className="min-w-0 flex-1">
          <Link
            to={`/employer/applications/${app.id}`}
            draggable={false}
            className="line-clamp-2 text-sm font-semibold text-slate-900 hover:text-brand-700"
          >
            {nameOf(app)}
          </Link>
          <p className="mt-0.5 text-xs text-slate-500">{tx("Nộp {{date}}", { date: formatDate(app.appliedAt, "—") })}</p>
        </div>
        {busy ? <Loader2 className="h-4 w-4 animate-spin text-brand-600" /> : handle}
      </div>
      {(score != null || (app.status === 'INTERVIEW_SCHEDULED' && app.interview)) && (
        <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
          {score != null && <MatchScoreBadge score={score} />}
          {app.status === 'INTERVIEW_SCHEDULED' && app.interview && <InterviewStatusBadge interview={app.interview} compact />}
        </div>
      )}
    </>
  );
}

function BoardCard({ app, score, busy }) {
  const movable = getNextStatuses(app).length > 0 && !busy;
  const { attributes, listeners, setNodeRef, setActivatorNodeRef, isDragging } = useDraggable({ id: app.id, disabled: !movable });
  // Chuột: kéo từ chỗ nào trên thẻ cũng được. Bàn phím và cảm ứng: dùng tay nắm, để vuốt trên thẻ vẫn cuộn trang.
  const { onMouseDown, ...handleListeners } = listeners || {};
  return (
    <li
      ref={setNodeRef}
      onMouseDown={onMouseDown}
      className={cn(
        'select-none rounded-xl border border-slate-200 bg-surface p-3 shadow-xs',
        movable && 'cursor-grab active:cursor-grabbing',
        (isDragging || busy) && 'opacity-40',
      )}
    >
      <CardBody
        app={app}
        score={score}
        busy={busy}
        handle={movable && (
          <button
            ref={setActivatorNodeRef}
            type="button"
            {...attributes}
            {...handleListeners}
            aria-label={tx("Chuyển bước cho {{name}}", { name: nameOf(app) })}
            className="-m-1.5 touch-none rounded-md p-1.5 text-slate-400 hover:text-slate-600"
          >
            <GripVertical className="h-4 w-4" />
          </button>
        )}
      />
    </li>
  );
}

function Lane({ status, apps, dragged, showTitle, scoreOf, busyId }) {
  const allowed = dragged ? getNextStatuses(dragged).includes(status) : false;
  const { setNodeRef, isOver } = useDroppable({ id: status, disabled: !allowed });
  return (
    <div
      ref={setNodeRef}
      className={cn(
        'flex-1 rounded-xl p-2 transition-colors',
        dragged && allowed && 'bg-brand-50 ring-1 ring-inset ring-brand-300',
        isOver && 'bg-brand-100 ring-2 ring-brand-500',
        dragged && !allowed && dragged.status !== status && 'opacity-50',
      )}
    >
      {showTitle && (
        <p className="mb-2 flex justify-between px-1 text-xs font-medium text-slate-500">
          {APPLICATION_STATUS_LABEL[status]} <span className="tabular-nums">{apps.length}</span>
        </p>
      )}
      <ul className="min-h-16 space-y-2">
        {apps.map((app) => <BoardCard key={app.id} app={app} score={scoreOf(app)} busy={busyId === app.id} />)}
        {apps.length === 0 && (
          <li className="flex h-16 items-center justify-center text-xs text-slate-400">
            {allowed ? tx("Thả vào đây") : tx("Chưa có hồ sơ")}
          </li>
        )}
      </ul>
    </div>
  );
}

/**
 * Bảng hồ sơ theo bước xử lý. Kéo thẻ sang bước khác là gọi `onMove(id, trạng thái)`; chỉ các bước backend cho phép
 * (nextStatuses) mới nhận thẻ. Kết quả lấy từ dữ liệu trang cha, nên bấm Huỷ ở hộp xác nhận thì thẻ tự về chỗ cũ.
 */
export default function ApplicationBoard({ applications, scoreOf, busyId, onMove }) {
  const [draggedId, setDraggedId] = useState(null);
  const sensors = useSensors(
    useSensor(MouseSensor, { activationConstraint: { distance: 6 } }),
    useSensor(TouchSensor, { activationConstraint: { delay: 120, tolerance: 8 } }),
    useSensor(KeyboardSensor),
  );
  const dragged = applications.find((a) => a.id === draggedId);
  const find = (id) => applications.find((a) => a.id === id);
  const laneName = (over) => (over ? APPLICATION_STATUS_LABEL[over.id] : '');

  return (
    <DndContext
      sensors={sensors}
      collisionDetection={hitLane}
      onDragStart={({ active }) => setDraggedId(active.id)}
      onDragCancel={() => setDraggedId(null)}
      onDragEnd={({ active, over }) => {
        setDraggedId(null);
        if (over && getNextStatuses(find(active.id)).includes(over.id)) onMove(active.id, over.id);
      }}
      accessibility={{
        screenReaderInstructions: { draggable: tx("Nhấn phím cách để nhấc thẻ, dùng phím mũi tên để di chuyển, nhấn phím cách lần nữa để thả, Esc để huỷ.") },
        announcements: {
          onDragStart: ({ active }) => tx("Đã nhấc hồ sơ của {{name}}", { name: nameOf(find(active.id) || {}) }),
          onDragOver: ({ over }) => (over ? tx("Đang ở bước {{step}}", { step: laneName(over) }) : undefined),
          onDragEnd: ({ over }) => (over ? tx("Đã thả vào bước {{step}}", { step: laneName(over) }) : tx("Đã huỷ di chuyển")),
          onDragCancel: () => tx("Đã huỷ di chuyển"),
        },
      }}
    >
      <div className="overflow-x-auto p-4">
        <div className="grid min-w-[58rem] grid-cols-4 gap-3">
          {COLUMNS.map(({ title, dot, lanes }) => (
            <section key={title} aria-label={title} className="flex min-h-72 flex-col rounded-2xl bg-slate-100 p-1.5">
              <h4 className="flex items-center gap-2 px-2.5 py-2 text-sm font-semibold text-slate-800">
                <span className={cn('h-2 w-2 rounded-full', dot)} aria-hidden />
                {title}
                <span className="ml-auto text-xs font-medium text-slate-500 tabular-nums">
                  {applications.filter((a) => lanes.includes(a.status)).length}
                </span>
              </h4>
              {lanes.map((status) => (
                <Lane
                  key={status}
                  status={status}
                  apps={applications.filter((a) => a.status === status)}
                  dragged={dragged}
                  showTitle={lanes.length > 1}
                  scoreOf={scoreOf}
                  busyId={busyId}
                />
              ))}
            </section>
          ))}
        </div>
      </div>
      <DragOverlay dropAnimation={null}>
        {dragged && (
          <div className="rotate-2 cursor-grabbing rounded-xl border border-brand-300 bg-surface p-3 shadow-raised">
            <CardBody app={dragged} score={scoreOf(dragged)} />
          </div>
        )}
      </DragOverlay>
    </DndContext>
  );
}
