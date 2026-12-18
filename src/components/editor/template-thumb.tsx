import type { TemplateId } from "@/lib/resume/types";

const INK = "#3b3f46";
const SOFT = "#c9cdd3";

function Lines({ x, y, w, n, gap = 4 }: { x: number; y: number; w: number; n: number; gap?: number }) {
  return (
    <>
      {Array.from({ length: n }, (_, i) => (
        <rect key={i} x={x} y={y + i * gap} width={i === n - 1 ? w * 0.7 : w} height="1.6" rx="0.8" fill={SOFT} />
      ))}
    </>
  );
}

/** A small schematic of a template's layout, drawn in the current accent colour. */
export function TemplateThumb({ id, accent, className }: { id: TemplateId; accent: string; className?: string }) {
  return (
    <svg viewBox="0 0 84 112" className={className} aria-hidden="true">
      <rect width="84" height="112" fill="#fff" />
      {id === "classic" ? (
        <>
          <rect x="24" y="10" width="36" height="4.5" rx="1" fill={INK} />
          <rect x="30" y="18" width="24" height="2" rx="1" fill={SOFT} />
          {[30, 60, 88].map((y) => (
            <g key={y}>
              <rect x="9" y={y} width="20" height="2.4" rx="1" fill={accent} />
              <rect x="9" y={y + 4.4} width="66" height="0.7" fill={accent} />
              <Lines x={9} y={y + 9} w={66} n={y === 88 ? 3 : 4} />
            </g>
          ))}
        </>
      ) : null}
      {id === "modern" ? (
        <>
          <rect width="27" height="112" fill={accent} />
          <circle cx="13.5" cy="16" r="6.5" fill="#fff" opacity="0.9" />
          {[30, 54, 78].map((y) => (
            <g key={y} opacity="0.85">
              <rect x="5" y={y} width="12" height="1.8" rx="0.9" fill="#fff" />
              <rect x="5" y={y + 6} width="17" height="1.4" rx="0.7" fill="#fff" opacity="0.6" />
              <rect x="5" y={y + 10} width="14" height="1.4" rx="0.7" fill="#fff" opacity="0.6" />
              <rect x="5" y={y + 14} width="16" height="1.4" rx="0.7" fill="#fff" opacity="0.6" />
            </g>
          ))}
          <rect x="33" y="10" width="34" height="4.5" rx="1" fill={accent} />
          <rect x="33" y="18" width="22" height="2" rx="1" fill={INK} />
          {[30, 62].map((y) => (
            <g key={y}>
              <rect x="33" y={y} width="16" height="2.2" rx="1" fill={accent} />
              <Lines x={33} y={y + 7} w={44} n={5} />
            </g>
          ))}
          <Lines x={33} y={94} w={44} n={3} />
        </>
      ) : null}
      {id === "compact" ? (
        <>
          <rect x="7" y="8" width="30" height="4" rx="1" fill={INK} />
          <rect x="7" y="14.5" width="20" height="1.8" rx="0.9" fill={accent} />
          <rect x="57" y="8" width="20" height="1.4" rx="0.7" fill={SOFT} />
          <rect x="60" y="11.5" width="17" height="1.4" rx="0.7" fill={SOFT} />
          <rect x="55" y="15" width="22" height="1.4" rx="0.7" fill={SOFT} />
          <rect x="7" y="19.5" width="70" height="1" fill={accent} />
          {[25, 47, 69, 91].map((y) => (
            <g key={y}>
              <rect x="7" y={y} width="70" height="4" fill={accent} opacity="0.14" />
              <rect x="9" y={y + 1.1} width="16" height="1.8" rx="0.9" fill={accent} />
              <Lines x={7} y={y + 7} w={70} n={4} gap={3.4} />
            </g>
          ))}
        </>
      ) : null}
      {id === "minimal" ? (
        <>
          <rect x="10" y="12" width="40" height="5" rx="1" fill={INK} opacity="0.85" />
          <rect x="10" y="21" width="26" height="1.8" rx="0.9" fill={SOFT} />
          {[38, 64, 88].map((y) => (
            <g key={y}>
              <rect x="10" y={y} width="12" height="1.6" rx="0.8" fill={accent} />
              <Lines x={30} y={y} w={44} n={y === 88 ? 3 : 4} gap={4.4} />
            </g>
          ))}
        </>
      ) : null}
      {id === "banner" ? (
        <>
          <rect width="84" height="27" fill={accent} />
          <rect x="9" y="8" width="34" height="5" rx="1" fill="#fff" />
          <rect x="9" y="16.5" width="22" height="2" rx="1" fill="#fff" opacity="0.7" />
          {[35, 66].map((y) => (
            <g key={y}>
              <rect x="9" y={y} width="2.6" height="2.6" rx="0.5" fill={accent} />
              <rect x="13.5" y={y} width="16" height="2.4" rx="1" fill={INK} />
              <Lines x={9} y={y + 7} w={40} n={5} />
            </g>
          ))}
          {[35, 60, 84].map((y) => (
            <g key={y}>
              <rect x="57" y={y} width="2.6" height="2.6" rx="0.5" fill={accent} />
              <rect x="61.5" y={y} width="12" height="2.4" rx="1" fill={INK} />
              <rect x="57" y={y + 7} width="9" height="3.4" rx="1" fill={accent} opacity="0.18" />
              <rect x="67.5" y={y + 7} width="8" height="3.4" rx="1" fill={accent} opacity="0.18" />
              <rect x="57" y={y + 12} width="12" height="3.4" rx="1" fill={accent} opacity="0.18" />
            </g>
          ))}
        </>
      ) : null}
    </svg>
  );
}
