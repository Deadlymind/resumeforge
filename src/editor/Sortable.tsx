"use client";

import { closestCenter, DndContext, type DragEndEvent, KeyboardSensor, PointerSensor, useSensor, useSensors } from "@dnd-kit/core";
import { SortableContext, sortableKeyboardCoordinates, useSortable, verticalListSortingStrategy } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { GripVertical } from "lucide-react";
import type { ReactNode } from "react";
import { t } from "@/i18n";

/** A list whose rows can be put in another order by dragging a handle, also with the keyboard. */
export function SortableList({ ids, onMove, children }: { ids: string[]; onMove: (from: number, to: number) => void; children: ReactNode }) {
  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 6 } }), useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }));
  const placeOf = (id: string | number) => ids.indexOf(String(id)) + 1;
  const drop = ({ active, over }: DragEndEvent) => {
    if (over && active.id !== over.id) onMove(placeOf(active.id) - 1, placeOf(over.id) - 1);
  };
  return (
    <DndContext
      sensors={sensors}
      collisionDetection={closestCenter}
      onDragEnd={drop}
      accessibility={{
        screenReaderInstructions: { draggable: t("Press space to pick up or drop, arrow keys to move, Escape to cancel.") },
        announcements: {
          onDragStart: ({ active }) => t("Picked up item {position}.", { position: placeOf(active.id) }),
          onDragOver: ({ over }) => (over ? t("Position {position} of {total}", { position: placeOf(over.id), total: ids.length }) : undefined),
          onDragEnd: ({ over }) => (over ? t("Dropped at position {position}.", { position: placeOf(over.id) }) : t("Move cancelled.")),
          onDragCancel: () => t("Move cancelled."),
        },
      }}
    >
      <SortableContext items={ids} strategy={verticalListSortingStrategy}>
        {children}
      </SortableContext>
    </DndContext>
  );
}

interface RowProps {
  id: string;
  /** What is moved, for screen readers: "Reorder Work experience". */
  label: string;
  className: string;
  /** Gets the handle and puts it anywhere in the row. */
  children: (handle: ReactNode) => ReactNode;
}

export function SortableRow({ id, label, className, children }: RowProps) {
  const { attributes, listeners, setNodeRef, setActivatorNodeRef, transform, transition, isDragging } = useSortable({ id });
  return (
    <div ref={setNodeRef} className={className} data-place={id} data-dragged={isDragging || undefined} style={{ transform: CSS.Translate.toString(transform), transition }}>
      {children(
        <button
          type="button"
          ref={setActivatorNodeRef}
          {...attributes}
          {...listeners}
          translate="no"
          aria-roledescription={t("Reorder")}
          aria-label={t("Reorder {label}. Press space, then use the arrow keys.", { label })}
          title={t("Drag to reorder")}
          className="grip"
        >
          <GripVertical size={18} strokeWidth={1.8} aria-hidden="true" />
        </button>,
      )}
    </div>
  );
}
