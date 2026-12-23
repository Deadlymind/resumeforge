"use client";

import { Pause, Play } from "lucide-react";
import type { CSSProperties } from "react";
import { plural, t } from "@/i18n";
import { type Look, SECONDS, WORDS_PER_SECOND } from "@/resume/look";
import { useLocale } from "@/use-locale";
import type { Playback } from "./playback";

/** Seven seconds on a stopwatch, with the button that starts them. */
export function Clock({ playback, look }: { playback: Playback; look: Look }) {
  useLocale();
  const { playing, seconds, toggle, seek } = playback;
  const read = Math.min(look.words.length, Math.floor(seconds * WORDS_PER_SECOND));
  return (
    <div className="clock">
      <p className="clock-time" aria-hidden="true">
        <span className="serif" data-time="" translate="no">
          {seconds.toFixed(1)}
        </span>{" "}
        <span>seconds</span>
      </p>
      <div className="clock-row">
        <button type="button" className="btn btn-main clock-play" onClick={toggle}>
          {playing ? <Pause size={18} strokeWidth={2} aria-hidden="true" /> : <Play size={18} strokeWidth={2} aria-hidden="true" />}
          {playing ? "Pause" : "Play"}
        </button>
        <input
          className="slide"
          type="range"
          data-slider=""
          min={0}
          max={SECONDS}
          step={0.25}
          defaultValue={seconds}
          style={{ "--part": `${(seconds / SECONDS) * 100}%` } as CSSProperties}
          aria-label="Time on the page"
          aria-valuetext={plural(read, "{seconds} seconds, {count} word read", "{seconds} seconds, {count} words read", { seconds: seconds.toFixed(1) })}
          onChange={(event) => seek(Number(event.target.value))}
        />
      </div>
    </div>
  );
}

/** The words that were read, in the order in which the eye met them. */
export function Stuck({ look }: { look: Look }) {
  useLocale();
  const left = look.total - look.words.length;
  return (
    <>
      <ol className="stuck" data-user-content="">
        {look.stops.map((stop) => (
          <li key={`${stop.block} ${stop.from}`} style={{ "--from": stop.from, "--to": stop.to } as CSSProperties}>
            <span>{stop.text}</span>
          </li>
        ))}
      </ol>
      <p className="hint">
        {left > 0
          ? plural(look.words.length, "In seven seconds, {count} of {total} words is read.", "In seven seconds, {count} of {total} words are read.", { total: look.total })
          : t("Every word is read.")}
      </p>
    </>
  );
}
