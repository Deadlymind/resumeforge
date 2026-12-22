"use client";

import { type PointerEvent, useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { type Look, SECONDS, WORDS_PER_SECOND } from "@/resume/look";

interface Point {
  /** Share of the width and the height of the page. */
  x: number;
  y: number;
}

/** The middle of every word that is read, as shares of the page it stands on. */
function pointsOn(page: HTMLElement): Point[] {
  const box = page.getBoundingClientRect();
  const out: Point[] = [];
  for (const word of page.querySelectorAll<HTMLElement>("[data-word]")) {
    const at = Number(word.dataset.word);
    // A word that is divided between two lines counts where it begins.
    const rect = word.getClientRects()[0];
    if (!rect || out[at]) continue;
    out[at] = { x: (rect.left + rect.width / 2 - box.left) / box.width, y: (rect.top + rect.height / 2 - box.top) / box.height };
  }
  return out;
}

const mix = (a: number, b: number, share: number) => a + (b - a) * share;

export interface Playback {
  /** For the element around the page and everything else that shows the time. */
  root: React.RefObject<HTMLDivElement | null>;
  playing: boolean;
  /** The time after the last pause or jump. While it plays, the time only stands in the page itself. */
  seconds: number;
  toggle: () => void;
  seek: (seconds: number) => void;
  /** Lets a mouse drag the spot over the page. */
  drag: { onPointerDown: (event: PointerEvent) => void; onPointerMove: (event: PointerEvent) => void };
}

/**
 * Moves the spot of attention over a page. It writes the number of words read so far to `--n` and the
 * place of the spot to `--x` and `--y`; the stylesheet does the rest, so nothing is rendered again.
 */
export function usePlayback(look: Look, rest: number): Playback {
  const root = useRef<HTMLDivElement>(null);
  const [playing, setPlaying] = useState(false);
  const [seconds, setSeconds] = useState(rest);
  const time = useRef(rest);
  const spot = useRef<Point | null>(null);
  const points = useRef<Point[]>([]);
  const frame = useRef(0);
  const started = useRef<{ at: number; from: number } | null>(null);

  const target = useCallback((): Point | null => {
    const all = points.current;
    if (!all.length) return null;
    const n = Math.min(time.current * WORDS_PER_SECOND, all.length - 1);
    const [a, b] = [all[Math.floor(n)], all[Math.ceil(n)]];
    if (!a || !b) return a ?? b ?? null;
    // The eye rests on a word and then goes on to the next one.
    const share = Math.max(0, ((n % 1) - 0.4) / 0.6);
    return { x: mix(a.x, b.x, share), y: mix(a.y, b.y, share) };
  }, []);

  const paint = useCallback(() => {
    const element = root.current;
    if (!element) return;
    element.style.setProperty("--n", (time.current * WORDS_PER_SECOND).toFixed(3));
    if (spot.current) {
      element.style.setProperty("--x", spot.current.x.toFixed(4));
      element.style.setProperty("--y", spot.current.y.toFixed(4));
    }
    for (const place of element.querySelectorAll("[data-time]")) place.textContent = time.current.toFixed(1);
    const slider = element.querySelector<HTMLInputElement>("input[data-slider]");
    if (slider) {
      slider.value = String(time.current);
      slider.style.setProperty("--part", `${(time.current / SECONDS) * 100}%`);
    }
  }, []);

  /** Runs while the time does, and until the spot has arrived. */
  const run = useCallback(() => {
    cancelAnimationFrame(frame.current);
    const calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let last = performance.now();
    const tick = (now: number) => {
      const step = Math.min(0.1, (now - last) / 1000);
      last = now;
      if (started.current) {
        time.current = Math.min(SECONDS, started.current.from + (now - started.current.at) / 1000);
        if (time.current >= SECONDS) {
          started.current = null;
          setPlaying(false);
          setSeconds(SECONDS);
        }
      }
      const to = target();
      const from = spot.current;
      let there = true;
      if (to && from && !calm) {
        const share = 1 - Math.exp(-step * 11);
        spot.current = { x: mix(from.x, to.x, share), y: mix(from.y, to.y, share) };
        there = Math.abs(to.x - spot.current.x) + Math.abs(to.y - spot.current.y) < 0.0008;
      } else if (to) spot.current = to;
      paint();
      if (started.current || !there) frame.current = requestAnimationFrame(tick);
    };
    frame.current = requestAnimationFrame(tick);
  }, [paint, target]);

  /** Looks up where the words stand. They move when the design, the language or a typeface changes. */
  const measure = useCallback(() => {
    const page = root.current?.querySelector<HTMLElement>("[data-rf-page]");
    if (!page?.offsetWidth) return;
    points.current = pointsOn(page);
    if (!spot.current) spot.current = target();
    run();
  }, [run, target]);

  useLayoutEffect(measure, [measure, look]);
  useEffect(() => {
    const { fonts } = document;
    fonts.addEventListener("loadingdone", measure);
    void fonts.ready.then(measure);
    return () => {
      fonts.removeEventListener("loadingdone", measure);
      cancelAnimationFrame(frame.current);
    };
  }, [measure]);

  const seek = useCallback(
    (to: number) => {
      started.current = null;
      time.current = Math.min(SECONDS, Math.max(0, to));
      setPlaying(false);
      setSeconds(time.current);
      run();
    },
    [run],
  );

  const toggle = useCallback(() => {
    if (started.current) {
      seek(time.current);
      return;
    }
    // From the beginning, unless somebody stopped it on the way.
    if (time.current >= SECONDS || time.current === rest) time.current = 0;
    started.current = { at: performance.now(), from: time.current };
    setPlaying(true);
    run();
  }, [rest, run, seek]);

  const follow = (event: PointerEvent) => {
    const page = (event.currentTarget as HTMLElement).querySelector<HTMLElement>("[data-rf-page]");
    const all = points.current;
    if (!page || !all.length) return;
    const box = page.getBoundingClientRect();
    const [x, y] = [(event.clientX - box.left) / box.width, (event.clientY - box.top) / box.height];
    let nearest = 0;
    let least = Number.POSITIVE_INFINITY;
    all.forEach((point, i) => {
      // Lines are far closer to each other than words, so a step down counts for more.
      const distance = Math.hypot(point.x - x, (point.y - y) * 3);
      if (distance < least) [nearest, least] = [i, distance];
    });
    seek((nearest + 1) / WORDS_PER_SECOND);
  };

  return {
    root,
    playing,
    seconds,
    toggle,
    seek,
    drag: {
      onPointerDown: (event) => {
        if (event.button !== 0) return;
        if (event.pointerType === "mouse") event.currentTarget.setPointerCapture(event.pointerId);
        follow(event);
      },
      onPointerMove: (event) => {
        if (event.pointerType === "mouse" && event.buttons & 1) follow(event);
      },
    },
  };
}
