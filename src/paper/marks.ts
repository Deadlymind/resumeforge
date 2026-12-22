import { createContext } from "react";

/** Words on the paper that are marked: read in the first seconds, asked for in an advert, or meant by a note. */
export interface Mark {
  from: number;
  to: number;
  kind: "seen" | "asked" | "noted";
  /** For words that were read: which one it is. */
  index?: number;
}

/** By the key of the block and the id of the part, with a space between them. */
export type Marks = ReadonlyMap<string, readonly Mark[]>;
export const markKey = (block: string, part: string): string => `${block} ${part}`;

export function marksOf(places: readonly { block: string; part: string; from: number; to: number }[], kind: Mark["kind"]): Marks {
  const out = new Map<string, Mark[]>();
  places.forEach(({ block, part, from, to }, index) => {
    const key = markKey(block, part);
    out.set(key, [...(out.get(key) ?? []), { from, to, kind, index }]);
  });
  return out;
}

export const MarksContext = createContext<Marks>(new Map());
