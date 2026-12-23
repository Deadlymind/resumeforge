"use client";

import { ArrowDown, ArrowUp, Copy, Ellipsis, Eye, EyeOff, Plus, Trash2 } from "lucide-react";
import { useId } from "react";
import { t } from "@/i18n";
import { Menu, MenuItem } from "@/parts/Menu";
import { KIND_META, newId, newItem } from "@/resume/defaults";
import { ops } from "@/resume/ops";
import { isBlank } from "@/resume/outline";
import { formatRange, joinList, splitList, spoken } from "@/resume/text";
import type { Item, Section } from "@/resume/types";
import { useBench } from "./bench";
import { DateField, pointsHint, summaryHint, Switch, TextArea, TextField } from "./fields";
import { NotesHere } from "./Notes";
import { SortableList, SortableRow } from "./Sortable";
import { useUndoToast } from "./undo";
import { Fold } from "./WritePanel";

const MORE = <Ellipsis size={19} strokeWidth={1.9} aria-hidden="true" />;

/** How an entry is called in the list, and what stands below it. */
function useName(section: Section, item: Item): { title: string; detail: string } {
  const { resume } = useBench();
  if (section.kind === "skills") {
    const list = splitList(item.text);
    return item.title.trim() ? { title: item.title.trim(), detail: joinList(list) } : { title: joinList(list.slice(0, 3)) || t("New skill group"), detail: "" };
  }
  const [title, employer] = [item.title.trim(), item.subtitle.trim()];
  const dates = spoken(resume.settings, () => formatRange(item, resume.settings.dateFormat));
  return { title: title || employer || t(`New ${KIND_META[section.kind].noun}`), detail: joinList([title && employer, dates].filter(Boolean)) };
}

function EntryFields({ section, item }: { section: Section; item: Item }) {
  const { resume, update } = useBench();
  const now = useId();
  const { fields } = KIND_META[section.kind];
  const set = (patch: Partial<Item>) => update(ops.patchItem(section.id, item.id, patch), `${item.id}.${Object.keys(patch)[0]}`);
  return (
    <>
      {fields.title && <TextField field={`${item.id}.title`} label={fields.title.label} value={item.title} placeholder={fields.title.placeholder} wide onChange={(title) => set({ title })} />}
      {fields.subtitle && <TextField field={`${item.id}.subtitle`} label={fields.subtitle.label} value={item.subtitle} placeholder={fields.subtitle.placeholder} wide onChange={(subtitle) => set({ subtitle })} />}
      {fields.dates === "range" && (
        <>
          <DateField field={`${item.id}.start`} label="Start" value={item.start} settings={resume.settings} onChange={(start) => set({ start })} />
          <DateField field={`${item.id}.end`} label="End" value={item.end} settings={resume.settings} now={item.current} onChange={(end) => set({ end })} />
          <label className="check is-wide" htmlFor={now}>
            <input id={now} type="checkbox" checked={item.current} onChange={(event) => set({ current: event.target.checked })} />
            <span>{section.kind === "experience" ? "I currently work here" : "Ongoing"}</span>
          </label>
        </>
      )}
      {fields.dates === "single" && <DateField field={`${item.id}.start`} label="Date" value={item.end} settings={resume.settings} onChange={(end) => set({ end })} />}
      {fields.location && <TextField field={`${item.id}.location`} label={fields.location.label} value={item.location} placeholder={fields.location.placeholder} wide={!fields.url} onChange={(location) => set({ location })} />}
      {fields.url && <TextField field={`${item.id}.url`} label={fields.url.label} type="url" value={item.url} placeholder={fields.url.placeholder} wide={!fields.location && fields.dates !== "single"} onChange={(url) => set({ url })} />}
      {fields.text && (
        <TextArea
          field={`${item.id}.text`}
          label={fields.text.label}
          value={item.text}
          placeholder={fields.text.placeholder}
          rows={fields.text.rows}
          kind={section.kind === "skills" ? "list" : fields.text.bullets ? "points" : "prose"}
          hint={section.kind === "skills" ? undefined : fields.text.bullets ? pointsHint(item.text) : summaryHint(item.text)}
          onChange={(text) => set({ text })}
        />
      )}
      <NotesHere of={(note) => note.source.item === item.id} />
    </>
  );
}

function Entry({ section, item, index }: { section: Section; item: Item; index: number }) {
  const { update, open, setOpen, goTo } = useBench();
  const undoable = useUndoToast();
  const { title, detail } = useName(section, item);
  const isOpen = open.items[section.id] === item.id;
  const show = (id: string | null) => setOpen((now) => ({ ...now, items: { ...now.items, [section.id]: id } }));
  return (
    <SortableRow id={item.id} label={title} className="entry">
      {(handle) => (
        <Fold
          open={isOpen}
          onToggle={() => show(isOpen ? null : item.id)}
          lead={handle}
          title={title}
          dimmed={item.hidden}
          detail={
            <span translate="no" dir="auto">
              {item.hidden ? t("Hidden") : detail}
            </span>
          }
          tools={
            <Menu label={t("More actions for {title}", { title })} className="icon-button" button={MORE}>
              <MenuItem icon={item.hidden ? Eye : EyeOff} onSelect={() => update(ops.patchItem(section.id, item.id, { hidden: !item.hidden }))}>
                {item.hidden ? "Show on resume" : "Hide from resume"}
              </MenuItem>
              <MenuItem icon={ArrowUp} disabled={index === 0} onSelect={() => update(ops.moveItem(section.id, index, index - 1))}>
                Move up
              </MenuItem>
              <MenuItem icon={ArrowDown} disabled={index === section.items.length - 1} onSelect={() => update(ops.moveItem(section.id, index, index + 1))}>
                Move down
              </MenuItem>
              <MenuItem
                icon={Copy}
                onSelect={() => {
                  const copy = newId();
                  update(ops.duplicateItem(section.id, item.id, copy));
                  goTo({ panel: "write", section: section.id, item: copy, field: `${copy}.title` });
                }}
              >
                Duplicate
              </MenuItem>
              <hr />
              <MenuItem
                icon={Trash2}
                danger
                onSelect={() => {
                  update(ops.removeItem(section.id, item.id));
                  undoable(t("Removed “{title}”", { title }));
                }}
              >
                Delete
              </MenuItem>
            </Menu>
          }
        >
          <EntryFields section={section} item={item} />
        </Fold>
      )}
    </SortableRow>
  );
}

export function SectionCard({ section, index, onToggle }: { section: Section; index: number; onToggle: () => void }) {
  const { resume, update, columns, open, goTo } = useBench();
  const undoable = useUndoToast();
  const meta = KIND_META[section.kind];
  const title = section.title.trim() || t(meta.label);
  const shown = section.items.filter((item) => !item.hidden && !isBlank(item)).length;
  const [only] = section.items;

  const add = () => {
    // One empty entry is enough: a second click leads to it.
    const empty = section.items.find((one) => !one.hidden && isBlank(one));
    const item = empty ?? newItem();
    if (!empty) update(ops.addItem(section.id, item));
    goTo({ panel: "write", section: section.id, item: item.id, field: `${item.id}.title` });
  };

  return (
    <SortableRow id={section.id} label={title} className="section">
      {(handle) => (
        <Fold
          open={open.section === section.id}
          onToggle={onToggle}
          lead={handle}
          title={title}
          dimmed={section.hidden}
          detail={section.hidden ? "Hidden" : meta.single || !shown ? undefined : <span translate="no">{shown}</span>}
          tools={
            <Menu label={t("More actions for {title}", { title })} className="icon-button" button={MORE}>
              <MenuItem icon={section.hidden ? Eye : EyeOff} onSelect={() => update(ops.patchSection(section.id, { hidden: !section.hidden }))}>
                {section.hidden ? "Show section on resume" : "Hide section from resume"}
              </MenuItem>
              <MenuItem icon={ArrowUp} disabled={index === 0} onSelect={() => update(ops.moveSection(index, index - 1))}>
                Move up
              </MenuItem>
              <MenuItem icon={ArrowDown} disabled={index === resume.sections.length - 1} onSelect={() => update(ops.moveSection(index, index + 1))}>
                Move down
              </MenuItem>
              <hr />
              <MenuItem
                icon={Trash2}
                danger
                onSelect={() => {
                  update(ops.removeSection(section.id));
                  undoable(t("Removed “{title}”", { title }));
                }}
              >
                Delete section
              </MenuItem>
            </Menu>
          }
        >
          {!meta.single && section.items.length === 0 && <p className="hint is-wide">{meta.description}</p>}
          {meta.single ? (
            only && (
              <div className="only" data-place={only.id}>
                <EntryFields section={section} item={only} />
              </div>
            )
          ) : (
            <div className="entries">
              <SortableList ids={section.items.map((item) => item.id)} onMove={(from, to) => update(ops.moveItem(section.id, from, to))}>
                {section.items.map((item, i) => (
                  <Entry key={item.id} section={section} item={item} index={i} />
                ))}
              </SortableList>
              <button type="button" className="text-button add" onClick={add}>
                <Plus size={18} strokeWidth={2} aria-hidden="true" />
                <span translate="no">{t(`Add ${meta.noun}`)}</span>
              </button>
            </div>
          )}
          <TextField field={`${section.id}.title`} label="Section heading" value={section.title} placeholder={meta.label} wide onChange={(value) => update(ops.patchSection(section.id, { title: value }), `${section.id}.title`)} />
          {columns && (
            <div className="is-wide">
              <Switch label="Place in side column" checked={section.sidebar} onChange={(sidebar) => update(ops.patchSection(section.id, { sidebar }))} />
            </div>
          )}
        </Fold>
      )}
    </SortableRow>
  );
}
