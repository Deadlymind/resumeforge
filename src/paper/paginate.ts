/** Decides which block of a column stands on which page. */

export interface Measured {
  key: string;
  height: number;
  /** Space above. It is dropped at the top of a page. */
  gap: number;
  /** Stays together with the next block. */
  keep: boolean;
  /** Height of one line, for blocks that may be divided between two lines. 0 for the others. */
  line: number;
}

/** A block on a page, or the stretch of it that stands there. */
export interface Slice {
  key: string;
  from: number;
  to: number;
  /** Whether this is all of it. */
  whole: boolean;
}

/** A paragraph is only divided when at least this many lines stand on either side. */
const LINES = 3;
const NEARLY = 0.5;

export function paginate(blocks: readonly Measured[], first: number, rest: number): Slice[][] {
  const pages: Slice[][] = [[]];
  let room = first;
  let y = 0;
  const turn = () => {
    pages.push([]);
    room = rest;
    y = 0;
  };
  const lines = (block: Measured) => (block.line > 0 ? Math.round(block.height / block.line) : 0);
  const divides = (block: Measured) => lines(block) >= LINES * 2;
  /** The least that has to stand below a block that keeps the next one. */
  const least = (block: Measured) => (divides(block) ? LINES * block.line : block.height);

  blocks.forEach((block, i) => {
    let chain = 0;
    for (let j = i; blocks[j]?.keep && blocks[j + 1]; j++) {
      const next = blocks[j + 1] as Measured;
      chain += next.gap + (next.keep ? next.height : least(next));
    }
    const gap = () => (y > 0 ? block.gap : 0);
    const fits = () => y + gap() + block.height + chain <= room + NEARLY;
    if (!fits() && !divides(block) && y > 0) turn();
    if (fits() || !divides(block)) {
      y += gap() + block.height;
      (pages.at(-1) as Slice[]).push({ key: block.key, from: 0, to: block.height, whole: true });
      return;
    }
    let done = 0;
    while (done < lines(block)) {
      const left = lines(block) - done;
      const free = Math.floor((room - y - gap() + NEARLY) / block.line);
      // All of it, or as much as leaves enough lines for the next page.
      const take = left <= free ? left : Math.min(free, left - LINES);
      if (take < LINES && take < left && y > 0) {
        turn();
        continue;
      }
      const some = Math.max(1, take);
      (pages.at(-1) as Slice[]).push({ key: block.key, from: done * block.line, to: (done + some) * block.line, whole: some === lines(block) });
      y += gap() + some * block.line;
      done += some;
      if (done < lines(block)) turn();
    }
  });
  return pages;
}
