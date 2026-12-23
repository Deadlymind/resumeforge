// How large the paper is shown. The first picture of the page is drawn before the editor is awake, so the
// same sums stand here twice: as a function, and as a small script inside the page.

/** Space around the paper, and the column for the notes with its distance. */
const PAD = 24;
const MARGIN = 244;
/** Smaller than this the words on the paper cannot be read, so the notes have to go somewhere else. */
const LEAST = 0.75;
const MOST = 1.15;
/** Below this width the paper takes all of it. */
const NARROW = 560;

export interface Fit {
  zoom: number;
  beside: boolean;
}

/** How large the paper can be in a space of this width, and whether the notes fit beside it. */
export function fitInto(width: number, pageWidth: number): Fit {
  const room = width - 2 * (width < NARROW ? 0 : PAD);
  const beside = (room - MARGIN) / pageWidth >= LEAST;
  return { zoom: Math.min(MOST, Math.max(0.2, (beside ? room - MARGIN : room) / pageWidth)), beside };
}

/** A4, the paper of the example. */
const WIDTH = 793.7;
const SUMS = `function(d){var w=d.clientWidth,r=w-(w<${NARROW}?0:${2 * PAD}),b=(r-${MARGIN})/${WIDTH}>=${LEAST};d.style.setProperty("--zoom",Math.min(${MOST},(b?r-${MARGIN}:r)/${WIDTH}).toFixed(4));if(b)d.dataset.beside=""}`;
/**
 * Stands before the editor in the markup and waits for the desk. On a slow line the page comes in pieces, and the browser
 * draws what it has: the paper has to have its size then. Without the stylesheet nobody knows the width of the desk yet.
 */
export const FIT = `(function(fit,o,try_){o=new MutationObserver(try_=function(){var d=document.querySelector(".desk-scroll");if(d&&d.clientWidth&&getComputedStyle(d).overscrollBehaviorX==="contain"){o.disconnect();document.removeEventListener("load",try_,true);fit(d)}});o.observe(document.documentElement,{childList:true,subtree:true});document.addEventListener("load",try_,true)})(${SUMS})`;

/** Marks a page that is about to show something else than the example, before it is drawn. The stylesheet waits then. */
export const WAIT = `try{if(/[?&](new|sample|template|tab)=/.test(location.search)||["resumeforge:v2","resumeforge:v1"].some(function(k){return/"resumes":\\[\\{/.test(localStorage.getItem(k)||"")}))document.documentElement.dataset.waits=""}catch(e){}`;
