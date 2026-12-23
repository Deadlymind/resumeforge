// Holds a job advert against a resume: which words the advert uses, and where the resume has them.
// Lists and counting, on this device. There is no language model in here and no score.
import { type Block, blocksOf, type Outline, wordsIn } from "./outline";
import { SKILLS } from "./skills";
import type { Job } from "./types";

export interface Place {
  block: string;
  part: string;
  from: number;
  to: number;
}
export interface Term {
  /** Stays the same however the word is written. */
  id: string;
  text: string;
  /** How often the advert has it. 0 for a word the writer added. */
  count: number;
  places: Place[];
  added: boolean;
}

// ── Words ──────────────────────────────────────────────────────────────────

/** Small words, and the words every advert is full of. They tell the language of an advert as well. */
const SMALL: Record<string, string> = {
  en: "a an the and or of to in on at for with by from as is are be been was were will would can could should may might must have has had do does did not no nor but if so than then that this these those it its we us our ours you your yours he she they them their i me my who whom which what when where why how all any both each few more most other some such only own same too very just also into over under up down out off about above below between through during before after again further once here there per via within across while including include includes etc e.g i.e like well good great best new one two three make made get take using use used around along least",
  de: "der die das den dem des ein eine einen einem einer eines und oder aber von zu zum zur im in am an auf aus bei mit nach über um für durch ohne gegen als wie ist sind sein war wird werden kann können soll sollte muss müssen haben hat hast du dich dir dein deine deinen deiner wir uns unser unsere unseren unserer sie ihr ihre ihren ihrer es er ich mich auch nicht nur sowie sich dass wenn dann hier dort mehr sehr gerne bereits idealerweise bzw etc z.b dabei damit daran bis vom beim ins alle allem allen jeder jede jedes etwas per viel viele weitere unter anderem gute guten gutes guter erste ersten",
  fr: "le la les l un une des du de d et ou mais à a au aux en dans sur sous avec sans pour par chez ce cet cette ces son sa ses leur leurs votre vos notre nos vous nous tu te toi il elle ils elles on je me se qui que quoi dont où est sont être sera avez avoir as ont plus moins très bien aussi ainsi comme si ne pas y afin entre vers lors tout tous toute toutes autre autres même bon bonne bonnes",
  es: "el la los las un una unos unas de del y o u pero a al en con sin para por como que quien cual cuyo donde cuando es son ser está están estar será tiene tienes tener ha han su sus tu tus nuestro nuestra nuestros nuestras te se nos lo le les más menos muy bien también así si no entre sobre hasta desde todo todos toda todas otro otros otra otras este esta estos estas ese esa buen buena buenas",
  it: "il lo la i gli le un uno una di del dello della dei degli delle e o ma a al allo alla ai agli alle da dal dalla in nel nella nei nelle con su sul sulla per tra fra come che chi cui dove quando è sono essere sarà hai ha avere tuo tua tuoi tue nostro nostra nostri nostre ti si ci vi più meno molto bene anche così se non tutto tutti tutta tutte altro altri altra altre questo questa buona buone",
  pt: "o a os as um uma uns umas de do da dos das e ou mas em no na nos nas com sem para por pelo pela como que quem qual onde quando é são ser será estar está tem ter seu sua seus suas teu tua nosso nossa nossos nossas te se mais menos muito bem também assim não entre sobre até desde todo todos toda todas outro outros outra outras este esta estes estas boa bom boas",
  nl: "de het een en of maar van naar in op aan bij met zonder voor door over om uit als dan dat die deze dit is zijn was wordt worden kan kunnen moet moeten heb hebt heeft hebben je jij jou jouw u uw wij we ons onze zij ze hun hij er ook niet geen wel zeer meer minder goed goede andere alle tot tussen tijdens binnen waar wat wie hoe wanneer bent",
  pl: "i oraz lub albo ale w we z ze na do od dla przez przy po pod nad za o u to ten ta te tego tej tych jest są być będzie masz mamy ma się nie tak jak co kto który która które czy gdzie kiedy twój twoja twoje nasz nasza nasze naszych nas nam ty my wy oni bardzo więcej także również między podczas inne inny dobra dobre dobry",
  tr: "ve veya ile için bir bu şu o da de ki mi ne gibi kadar daha çok en olan olarak olmak olması sahip her tüm bizim sizin siz biz ben sen onlar ya hem ise göre sonra önce üzere iyi",
  id: "dan atau yang di ke dari untuk dengan pada adalah ini itu akan dapat bisa harus tidak kami kita anda mereka oleh sebagai dalam serta juga lebih memiliki para agar baik antara setiap",
  ru: "и или но в во на с со к ко от до из у о об по за для при без над под между через это этот эта эти тот та те что кто как где когда который которая которые быть есть был будет не ни да нет мы вы ты я он она они наш наша наши нашей ваш ваша ваши вас вам нас нам также более очень все всех другие умение хорошее хорошие",
  uk: "і й та або але в у на з із зі до від для при без над під між через це цей ця ці той та ті що хто як де коли який яка які бути є був буде не ні так ми ви ти я він вона вони наш наша наші нашої ваш ваша ваші вас вам нас нам також більш дуже всі усіх інші вміння добре добрі",
  vi: "và hoặc của là có cho với trong trên tại từ đến được các những một này đó không bạn chúng tôi ta sẽ đã đang để về theo như khi nếu cũng rất hơn tốt",
};
/** Words that say nothing about a job. */
const FILLER: Record<string, string> = {
  en: "experience experiences years year team teams work working works role roles job jobs skill skills ability abilities able strong excellent solid proven demonstrated demonstrable relevant previous prior extensive hands-on knowledge understanding familiarity familiar proficiency proficient fluent fluency expertise background confident comfortable looking seeking candidate candidates applicant applicants company companies business join opportunity opportunities environment responsibilities responsible responsibility requirements requirement required require requires preferred desirable desired ideal ideally plus advantage bonus must need needs needed help support supporting provide providing ensure ensuring manage managing develop developing deliver delivering lead leading build building create creating maintain maintaining collaborate day daily week weekly month full-time part-time permanent contract salary benefits holiday holidays pension registered closely performance-related improve write writing run running plan planning organise organising organize organizing check checking keep keeping report reports date shifts nights office remote hybrid apply application applications please cv send degree level high quality people person passionate passion motivated enthusiastic dynamic fast-paced growing success successful position positions offer offers offered minimum nice similar field area areas knowing within wide range key duties tasks own first time life part world today currently based location hours start love want bring brings what we're you'll you're we'll they're join about us",
  de: "erfahrung erfahrungen berufserfahrung kenntnisse fähigkeiten fähigkeit jahre jahr team teams arbeit arbeiten aufgaben aufgabe stelle stellen profil unternehmen firma job jobs bereich bereiche umgang verantwortung verantwortlich anforderungen voraussetzung voraussetzungen wünschenswert vorteil suchen gesucht bieten bewerbung bewerben bewerber abgeschlossene abgeschlossenes ausbildung studium vergleichbare vollzeit teilzeit unbefristet gehalt urlaub urlaubstage benefits möglichkeit möglichkeiten freude interesse sicherer sichere sicheren unterstützung unterstützen tätigkeit m/w/d w/m/d d gmbh telefon mail e-mail kunden kunde kundinnen bearbeitung betreuung pflege durchführung erstellung insbesondere kaufmännische kaufmännischen technische system",
  fr: "expérience expériences années année ans équipe équipes travail poste postes profil entreprise entreprises société emploi missions mission compétences compétence connaissance connaissances capacité capacités maîtrise responsable responsabilités recherche recherchons candidat candidature candidatures cdi cdd salaire avantages temps plein partiel requis requise souhaité souhaitée atout idéalement minimum formation diplôme niveau sens bonne h/f f/h",
  es: "experiencia años año equipo equipos trabajo puesto perfil empresa empresas empleo funciones función habilidades habilidad conocimiento conocimientos capacidad responsable responsabilidades requisitos requisito buscamos candidato candidatos ofrecemos contrato salario jornada completa parcial imprescindible deseable valorable mínimo nivel formación título",
  it: "esperienza anni anno team lavoro ruolo profilo azienda aziende mansioni competenze competenza conoscenza conoscenze capacità responsabile responsabilità requisiti requisito cerchiamo candidato candidati offriamo contratto retribuzione tempo pieno parziale richiesto richiesta preferibile gradita minimo livello diploma laurea buona",
  pt: "experiência anos ano equipa equipe trabalho cargo vaga perfil empresa empresas funções função competências conhecimento conhecimentos capacidade responsável responsabilidades requisitos requisito procuramos buscamos candidato candidatos oferecemos contrato salário tempo integral parcial obrigatório desejável mínimo nível formação",
  nl: "ervaring jaar jaren team teams werk werken functie functies profiel bedrijf bedrijven baan taken taak vaardigheden vaardigheid kennis vermogen verantwoordelijk verantwoordelijkheden eisen vereist gewenst pre zoeken gezocht bieden sollicitatie solliciteren kandidaat salaris vakantiedagen fulltime parttime minimaal niveau opleiding diploma",
  pl: "doświadczenie doświadczenia lata lat rok zespół zespołu praca pracy stanowisko stanowisku profil firma firmy obowiązki zadania umiejętność umiejętności znajomość wiedza zdolność odpowiedzialność wymagania wymagane mile widziane szukamy poszukujemy oferujemy umowa umowę wynagrodzenie minimum poziom wykształcenie kandydat kandydata",
  ru: "опыт опыта лет год года команда команде команду работа работы работе должность вакансия компания компании обязанности обязанность задачи навыки знание знания требования условия ищем предлагаем зарплата график полный занятость кандидат желательно плюсом образование уровень",
  uk: "досвід досвіду років рік року команда команді команду робота роботи роботі посада вакансія компанія компанії обов'язки завдання навички знання вимоги умови шукаємо пропонуємо зарплата графік повна зайнятість кандидат бажано плюсом освіта рівень",
};
/** Words that only join others to one name: "atención al cliente", "permis de conduire", "uprawnienia na wózki". */
const JOINS = new Set("de para del della dello dell dei degli delle di da do dos das du des d la le les el los las al ai alla alle per van voor na po od z ze w по на в с для от із з до від".split(" "));
const joins = (word: string): boolean => JOINS.has(word.toLowerCase());
/** Vietnamese writes every syllable on its own, so its names have more words. */
const VIETNAMESE = /[ăđơưạảấầẩẫậắằẳẵặẹẻẽếềểễệỉịọỏốồổỗộớờởỡợụủứừửữựỳỵỷỹ]/i;

const sets = new Map<string, Set<string>>();
const setOf = (list: Record<string, string>, language: string): Set<string> => {
  const key = `${list === SMALL ? "s" : "f"}${language}`;
  let set = sets.get(key);
  if (!set) {
    set = new Set((list[language] ?? "").split(" "));
    sets.set(key, set);
  }
  return set;
};

/** The language an advert is written in, from its small words. */
export function languageOf(text: string): string {
  const words = text.toLowerCase().match(/[\p{L}']+/gu) ?? [];
  let best = "";
  let most = Math.max(2, words.length * 0.08);
  for (const language of Object.keys(SMALL)) {
    const set = setOf(SMALL, language);
    const count = words.filter((word) => set.has(word)).length;
    if (count > most) [best, most] = [language, count];
  }
  return best;
}

const plain = (word: string): string =>
  word
    .toLowerCase()
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .replace(/ł/g, "l")
    .replace(/ß/g, "ss")
    .replace(/[’']s$/, "");

/** Cuts English endings, so that "managing budgets" and "manage a budget" meet. */
function stem(word: string): string {
  let s = plain(word);
  if (s.length < 4 || /[\d+#.]/.test(s)) return s;
  if (/ies$/.test(s) && s.length > 4) s = `${s.slice(0, -3)}y`;
  else if (/(ch|sh|x|ss|z)es$/.test(s)) s = s.slice(0, -2);
  else if (/s$/.test(s) && !/(ss|us|is)$/.test(s)) s = s.slice(0, -1);
  if (/ing$/.test(s) && s.length > 5) s = s.slice(0, -3).replace(/([bdglmnprt])\1$/, "$1");
  else if (/ed$/.test(s) && s.length > 4 && !/eed$/.test(s)) s = s.slice(0, -2).replace(/([bdglmnprt])\1$/, "$1");
  else if (/ement$/.test(s) && s.length > 7) s = s.slice(0, -5);
  return s.replace(/[ey]$/, "");
}

/** Whether two words are the same but for an ending such as the "s" of a plural. */
const closeWord = (a: string, b: string): boolean => plain(a).replace(/s$/, "") === plain(b).replace(/s$/, "");

/** Whether two words are forms of the same one. Languages with many endings are compared by their beginnings. */
function sameWord(a: string, b: string): boolean {
  const [x, y] = [stem(a), stem(b)];
  if (x === y) return true;
  if (/^[\x20-\x7e]*$/.test(a + b) || Math.min(x.length, y.length) < 5) return false;
  let same = 0;
  while (same < x.length && x[same] === y[same]) same++;
  return same >= 5 && same / Math.max(x.length, y.length) >= 0.75;
}

interface Token {
  text: string;
  from: number;
  to: number;
}
/** Words without the signs around them. "C++", "C#", ".NET", "Node.js" and "CI/CD" stay whole; "problem-solving" is two. */
export function tokens(text: string): Token[] {
  if (/[\u3040-\u30ff\u3400-\u9fff]/.test(text)) return wordsIn(text).map(({ from, to }) => ({ text: text.slice(from, to), from, to }));
  return Array.from(text.matchAll(/\.?[\p{L}\p{N}][\p{L}\p{M}\p{N}]*(?:[.'’/][\p{L}\p{N}]+)*(?:\+\+|\+|#)?/gu), (match) => {
    // The French and Italian article in "d'Excel" is no part of the word.
    const article = /^(?:[dljmnstc]|qu|dell|nell|all|sull|un)['’](?=\p{L}{2})/iu.exec(match[0])?.[0].length ?? 0;
    return { text: match[0].slice(article), from: match.index + article, to: match.index + match[0].length };
  });
}

/** Where the words of `name` stand in a text one after the other, or, when `loose`, anywhere close to each other. */
function find(name: readonly string[], text: readonly Token[], loose = false, same = sameWord): { from: number; to: number } | null {
  if (!name.length) return null;
  for (let i = 0; i + name.length <= text.length; i++) {
    if (name.every((word, j) => same(word, (text[i + j] as Token).text))) return { from: (text[i] as Token).from, to: (text[i + name.length - 1] as Token).to };
  }
  if (!loose || name.length < 2) return null;
  const at = name.map((word) => text.findIndex((token) => sameWord(word, token.text)));
  const [first, last] = [Math.min(...at), Math.max(...at)];
  return first >= 0 && last - first <= name.length + 3 ? { from: (text[first] as Token).from, to: (text[last] as Token).to } : null;
}

const idOf = (text: string): string => tokens(text).map((token) => stem(token.text)).join(" ");

// ── The advert ─────────────────────────────────────────────────────────────

/** Headings after which an advert talks about itself. */
const ASIDE =
  /^\W*(about (us|the company)|who we are|our (story|values|company)|benefits|perks|what we offer|we offer|our offer|compensation|salary|how to apply|equal opportunit\w*|diversity|contact|über uns|wir bieten|das bieten wir( dir| ihnen)?|unser angebot|benefits|kontakt|bewerbung|à propos( de nous)?|qui sommes-nous|nous offrons|nous proposons|avantages|sobre nosotros|ofrecemos|qué ofrecemos|beneficios|chi siamo|cosa offriamo|offriamo|sobre nós|oferecemos|over ons|wat wij bieden|wij bieden|o nas|oferujemy|co oferujemy|о нас|мы предлагаем|условия|про нас|ми пропонуємо|умови)\b.{0,24}$/iu;
/** Headings after which it says what it wants. */
const WANTS =
  /(require|qualif|what you('| wi)ll|your (profile|tasks|role|skills)|you (bring|have|are|will)|must have|nice to have|responsibilit|we('| a)re looking|looking for|essential|desirable|dein profil|ihr profil|deine aufgaben|ihre aufgaben|anforderung|das bringst du|qualifikation|votre profil|profil recherché|vos missions|compétences|requisitos|perfil|funciones|requisiti|cosa cerchiamo|competenze|jouw profiel|wij vragen|functie-eisen|wymagania|obowiązki|требования|обязанности|вимоги|обов)/iu;
/** Sentences that stand in every advert and ask for nothing. */
const LEGAL = /(equal opportunit|regardless of|sexual orientation|gender identity|privacy (policy|notice)|without regard to|ungeachtet|unabhängig von (geschlecht|alter|herkunft)|schwerbehind|handicap|orientation sexuelle|discapacidad)/iu;

interface Line {
  text: string;
  /** A point of a list. */
  point: boolean;
  wanted: boolean;
}

/** "Head of Lost Property": a line in which every larger word has a capital. */
const isTitle = (text: string): boolean => {
  const words = tokens(text).filter((word) => word.text.length > 3);
  return words.length > 1 && words.every((word) => /^\p{Lu}/u.test(word.text));
};

function linesOf(advert: string, language: string): Line[] {
  const out: Line[] = [];
  let mood: "open" | "aside" | "wants" = "open";
  let lines = 0;
  const all = advert.replace(/\r\n?/g, "\n").split("\n").filter((line) => line.trim());
  for (const raw of all) {
    lines++;
    const point = /^\s*(?:[-*•·▪◦‣–—✓✔]|\d{1,2}[.)])\s+/.test(raw);
    const text = raw.replace(/^\s*(?:[-*•·▪◦‣–—✓✔]|\d{1,2}[.)])\s+/, "").trim();
    if (!text) continue;
    const heading = !point && text.length < 70 && !/[.!?]$/.test(text);
    if (heading && ASIDE.test(text)) mood = "aside";
    else if (heading && WANTS.test(text)) mood = "wants";
    if (mood === "aside" || LEGAL.test(text)) continue;
    // The name of the job, the company, and what stands over a list.
    if (heading && all.length > 1 && (lines === 1 || /:$/.test(text) || WANTS.test(text) || (language !== "de" && isTitle(text)))) continue;
    out.push({ text, point, wanted: point || mood === "wants" });
  }
  return out;
}

/** Words at the start of a point that lead to what it is about: "Proven experience with". */
const LEAD =
  /^(?:(?:you (?:have|bring|are|will|can)|we (?:need|expect)|an?|the|your|our|any|some|very|proven|strong|solid|excellent|good|great|deep|basic|sound|thorough|working|hands-on|demonstrable|demonstrated|relevant|previous|prior|extensive|professional|practical|first|initial|at least|minimum(?: of)?|\d+\+?(?:\s*(?:-|–|to)\s*\d+)?|years?['’]?|experience|expertise|knowledge|understanding|familiarity|proficiency|proficient|fluency|fluent|command|familiar|confident|confidence|comfortable|skilled|skills?|ability|able|background|track record|passion|a plus|bonus|ideally|preferably|including|such as|e\.g\.|use|using|of|in|with|to|for|and|or|gute|sehr|sichere[rn]?|fundierte|erste|mehrjährige|einschlägige|idealerweise|erfahrungen?|kenntnisse|berufserfahrung|umgang|im|in|mit|von|und|der|den|dem|die|bonnes?|solides?|une?|première|expérience|connaissances?|maîtrise|capacité|de|du|des|d['’]|en|dans|avec|et|à|experiencia|conocimientos?|dominio|buen[ao]s?|con|y|esperienza|conoscenza|buon[ae]?|ottima|e|experiência|conhecimentos?|ervaring|kennis|goede|met|van|en|doświadczenie|znajomość|dobra|w|z|i)(?=[\s,:]|$)[\s,:]*)+/iu;
const TAIL = /[\s,]+(?:(?:is|are|would be|as)\s+)?(?:(?:an?|of)\s+)?(?:skills?|experience|knowledge|required|requirement|preferred|desirable|essential|welcome|plus|advantage|bonus|asset|must|etc\.?|von vorteil|wünschenswert|erforderlich|souhaitée?s?|requise?s?|deseable|valorable|gradit[ao]|desejável|gewenst|mile widzian[aey])[\s.]*$/iu;

/**
 * The words of an advert that a resume can answer: known skills and tools, the points of its lists,
 * names and abbreviations, and words that come back. The strongest first.
 */
export function termsOf(advert: string, most = 24): { text: string; count: number }[] {
  const language = languageOf(advert);
  const lines = linesOf(advert, language);
  if (!lines.length) return [];
  const small = setOf(SMALL, language || "en");
  const filler = setOf(FILLER, language || "en");
  const noise = (word: string) => small.has(word.toLowerCase()) || filler.has(word.toLowerCase());
  const read = lines.map((line) => ({ ...line, tokens: tokens(line.text) }));
  const found = new Map<string, { text: string; count: number; score: number }>();
  const covered = new Set<string>();
  /** The words of known skills only, and the words of each point that was taken. */
  const named = new Set<string>();
  const taken: Set<string>[] = [];
  const add = (text: string, score: number, count = 1, id = idOf(text)) => {
    if (!id) return;
    const old = found.get(id);
    if (old) Object.assign(old, { count: old.count + count, score: old.score + Math.min(score, 1) * 0.5 });
    else found.set(id, { text, count, score });
  };

  // What nearly every trade knows by name.
  for (const { names, common } of SKILLS) {
    let count = 0;
    let score = 0;
    let shown = "";
    for (const line of read) {
      const name = names
        .map((one) => {
          const words = tokens(one).map((token) => token.text);
          // A single word has to be that word: "report the damage" does not ask for reporting.
          return { one, at: find(words, line.tokens, false, words.length > 1 ? sameWord : closeWord) };
        })
        .find(({ one, at }) => at && (one !== one.toUpperCase() || one.length > 5 || line.text.slice(at.from, at.to) === one));
      if (!name?.at) continue;
      count++;
      // As the advert writes it: that is what somebody searches the resumes for.
      shown ||= line.text.slice(name.at.from, name.at.to);
      score = Math.max(score, (common ? 1.2 : 4) + (line.wanted ? 1 : 0));
      for (const token of line.tokens) {
        if (token.from < name.at.from || token.to > name.at.to) continue;
        covered.add(stem(token.text));
        named.add(stem(token.text));
      }
    }
    if (count) add(shown, score + Math.min(count, 4) * 0.4, count, idOf(names[0] as string));
  }

  // Short points of a list: "Strong experience with staff rotas and budgets".
  for (const line of read) {
    if (!line.point) continue;
    const pieces = line.text
      .replace(/\([^)]*\)/g, ",")
      .replace(TAIL, "")
      .split(/[,;:•]|\s(?:and|or|und|oder|sowie|et|ou|y|o|e|en|of|oraz|lub|и|или|та|або)\s|\s[–—-]\s|[.!?](?:\s|$)/u);
    for (const piece of pieces) {
      const text = piece.trim().replace(LEAD, "").replace(TAIL, "").trim();
      // Small words inside split it once more: "work with designers on our design system".
      const every = tokens(text);
      const oneName = language !== "en" && every.length < 7 && every.some((word) => joins(word.text)) && every.every((word) => joins(word.text) || !small.has(word.text.toLowerCase()));
      const parts: Token[][] = [[]];
      for (const word of every) {
        if (small.has(word.text.toLowerCase()) && !oneName) parts.push([]);
        else (parts.at(-1) as Token[]).push(word);
      }
      const whole = parts.length === 1;
      const weak = (word: Token) => noise(word.text) || (oneName && joins(word.text));
      for (const words of parts) {
        while (words[0] && weak(words[0])) words.shift();
        while (words.length && weak(words.at(-1) as Token)) words.pop();
        const [begin, end] = [words[0], words.at(-1)];
        const main = words.filter((word) => !(oneName && joins(word.text))).map((word) => stem(word.text));
        if (!begin || !end || main.length > (VIETNAMESE.test(text) ? 7 : 3)) continue;
        // "Excel macros" when Excel is there already, or the same words once more. "Route planning" beside "Budget planning" stays.
        const known = main.filter((word) => named.has(word)).length;
        if ((known && main.length - known < 2) || taken.some((term) => main.every((word) => term.has(word)))) continue;
        if (words.length === 1) {
          const abbreviation = begin.text.length > 1 && begin.text === begin.text.toUpperCase() && /\p{L}/u.test(begin.text);
          if (!abbreviation && (begin.text.length < (whole ? 4 : 6) || /^\d/.test(begin.text) || (language === "de" && !/^\p{Lu}/u.test(begin.text)) || (!whole && (language || "en") === "en"))) continue;
        }
        add(text.slice(begin.from, end.to), (whole ? 2.4 : 1.6) + (words.length > 1 ? 0.5 : 0));
        taken.push(new Set(main));
        for (const word of words) covered.add(stem(word.text));
      }
    }
  }

  // Names and abbreviations inside a sentence. In German every noun has a capital, so there only the abbreviations count.
  const names = language === "de" ? /^(?=.*[A-Z].*[A-Z])[\p{L}\p{N}/+#.-]{2,12}$/u : /^(?:\p{Lu}[\p{L}\p{N}/+#.-]+)$/u;
  for (const line of read) {
    line.tokens.forEach((token, i) => {
      const start = i === 0 || /[.!?:]\s*$/.test(line.text.slice(0, token.from));
      const short = token.text.length > 1 && token.text.length < 7 && token.text === token.text.toUpperCase() && /\p{Lu}/u.test(token.text);
      if ((start && !short) || !names.test(token.text) || noise(token.text) || covered.has(stem(token.text))) return;
      // A name that is only mentioned once and not asked for is most likely the town.
      if (short || line.wanted) add(token.text, short ? 2.4 : 1.7);
    });
  }

  // Whatever an advert says more than once matters to it.
  const often = new Map<string, { text: string; count: number }>();
  for (const line of read) {
    for (const { text } of line.tokens) {
      const key = stem(text);
      if (text.length < 4 || noise(text) || covered.has(key) || found.has(key) || /^\d/.test(text)) continue;
      const old = often.get(key);
      if (old) old.count++;
      else often.set(key, { text: language === "de" ? text : text.toLowerCase(), count: 1 });
    }
  }
  for (const { text, count } of often.values()) if (count > 1) add(text, 0.8 + Math.min(count, 5) * 0.35, count);

  return [...found.values()]
    .sort((a, b) => b.score - a.score)
    .slice(0, most)
    .map(({ text, count }) => ({ text, count }));
}

const sameWords = (a: string, b: string): boolean => {
  const [x, y] = [tokens(a), tokens(b)];
  return x.length === y.length && x.every((token, i) => sameWord(token.text, (y[i] as Token).text));
};

/** The other names of a skill: a resume with "GDPR" answers an advert that says "data protection". */
const namesFor = (term: string): string[] => {
  const skill = SKILLS.find(({ names }) => names.some((name) => sameWords(name, term)));
  return skill ? [term, ...skill.names] : [term];
};

/** Everywhere a resume has the term. */
export function placesOf(term: string, blocks: readonly Block[]): Place[] {
  const names = namesFor(term).map((name) => tokens(name).map((token) => token.text));
  const together = term.replace(/\s+/g, "");
  const out: Place[] = [];
  for (const block of blocks) {
    if (block.role === "heading") continue;
    for (const part of block.parts) {
      if (part.id === "photo" || part.address) continue;
      if (/[\u3040-\u30ff\u3400-\u9fff]/.test(term)) {
        const at = part.text.indexOf(together);
        if (at >= 0) out.push({ block: block.key, part: part.id, from: at, to: at + together.length });
        continue;
      }
      const words = tokens(part.text);
      const hit = names.map((name) => find(name, words)).find(Boolean) ?? find((names[0] as string[]).filter((word) => !joins(word)), words, true);
      if (hit) out.push({ block: block.key, part: part.id, ...hit });
    }
  }
  return out;
}

/** The terms of an advert and where the resume has them, with the writer's own additions and without what was put aside. */
export function checkAdvert(job: Job, outline: Outline): Term[] {
  const blocks = blocksOf(outline);
  const ignored = new Set(job.ignored.map(idOf));
  const terms = [...job.added.map((text) => ({ text, count: 0 })), ...termsOf(job.advert)];
  const seen = new Set<string>();
  return terms.flatMap(({ text, count }) => {
    const id = idOf(text);
    if (seen.has(id) || (ignored.has(id) && count > 0)) return [];
    seen.add(id);
    return [{ id, text, count, places: placesOf(text, blocks), added: count === 0 }];
  });
}
