"use client";

import type { CSSProperties, ReactNode } from "react";
import {
  closestCenter,
  DndContext,
  KeyboardSensor,
  PointerSensor,
  useSensor,
  useSensors,
  type DragEndEvent,
} from "@dnd-kit/core";
import { SortableContext, sortableKeyboardCoordinates, useSortable, verticalListSortingStrategy } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { GripVertical } from "lucide-react";
import { t } from "@/i18n";
import { cn } from "@/lib/utils";

/** A vertical list whose rows can be reordered by dragging a handle or with the keyboard. */
export function SortableList({
  ids,
  onMove,
  children,
}: {
  ids: string[];
  onMove: (from: number, to: number) => void;
  children: ReactNode;
}) {
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  );
  const onDragEnd = (event: DragEndEvent) => {
    const { active, over } = event;
    if (!over || active.id === over.id) return;
    const from = ids.indexOf(String(active.id));
    const to = ids.indexOf(String(over.id));
    if (from >= 0 && to >= 0) onMove(from, to);
  };
  return (
    <DndContext
      sensors={sensors}
      collisionDetection={closestCenter}
      onDragEnd={onDragEnd}
      accessibility={{
        screenReaderInstructions: { draggable: t("Press space to pick up or drop, arrow keys to move, Escape to cancel.") },
        announcements: {
          onDragStart: ({ active }) => t("Picked up item {position}.", { position: ids.indexOf(String(active.id)) + 1 }),
          onDragOver: ({ over }) => over ? t("Position {position} of {total}", { position: ids.indexOf(String(over.id)) + 1, total: ids.length }) : undefined,
          onDragEnd: ({ over }) => over ? t("Dropped at position {position}.", { position: ids.indexOf(String(over.id)) + 1 }) : t("Move cancelled."),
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

export interface SortableRowRender {
  /** The drag handle. Place it anywhere inside the row. */
  handle: ReactNode;
  dragging: boolean;
}

export function SortableRow({
  id,
  label,
  className,
  children,
}: {
  id: string;
  /** What is being moved, for screen readers: "Reorder Work experience". */
  label: string;
  className?: string;
  children: (row: SortableRowRender) => ReactNode;
}) {
  const { attributes, listeners, setNodeRef, setActivatorNodeRef, transform, transition, isDragging } = useSortable({ id });
  const style: CSSProperties = {
    transform: CSS.Translate.toString(transform),
    transition,
    zIndex: isDragging ? 20 : undefined,
    position: "relative",
  };
  const handle = (
    <button
      type="button"
      ref={setActivatorNodeRef}
      {...attributes}
      {...listeners}
      translate="no"
      aria-roledescription={t("Reorder")}
      aria-label={t("Reorder {label}. Press space, then use the arrow keys.", { label })}
      className="flex size-7 shrink-0 cursor-grab touch-none items-center justify-center rounded-md text-muted-foreground/70 outline-none hover:bg-muted hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring active:cursor-grabbing"
    >
      <GripVertical className="size-4" />
    </button>
  );
  return (
    <div ref={setNodeRef} style={style} className={cn(className, isDragging && "shadow-lg ring-1 ring-brand/40")}>
      {children({ handle, dragging: isDragging })}
    </div>
  );
}
