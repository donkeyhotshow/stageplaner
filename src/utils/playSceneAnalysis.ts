export interface PlayScene {
  title: string;
  text: string;
  characters: string[];
}

const sectionHeading = /^(?:пролог|епілог|эпилог|prologue|epilogue)(?:\s+.*|[.:—–-].*|)$/iu;
const numberedHeading = /^(?:ява|явление|сцена|scene|картина|дія|действие|акт|act)\s+(?:\d+|[ivxlcdm]+|[іівх]+)(?:[.):]|(?:\s*[—–:-]\s*).+)?$/iu;
const dottedHeading = /^(?:ява|явление|сцена|scene|картина|дія|действие|акт|act)\s+(?:\d+|[ivxlcdm]+|[іівх]+)[.):]?\s+.{1,100}$/iu;
const wordHeading = /^(?:ява|явление|сцена|scene|картина|дія|действие|акт|act)\s+(?:перша|друга|третя|четверта|п’ята|п'ята|шоста|сьома|восьма|дев’ята|десята|первая|первое|вторая|второе|третья|третье|четв[её]ртая|пятая|шестая|седьмая|восьмая|девятая|десятая|first|second|third|fourth|fifth)(?:[.:)]|\s*[—–:-]\s*.+)?$/iu;
const actHeading = /^(?:дія|действие|акт|act)\s/iu;
const speakerLabel = /^\s*([\p{L}][\p{L}\p{M}\d'’ʼ -]{0,45}?)(?:\s*\([^()\n]{1,60}\))?\s*[:：]\s*\S/iu;
const ignoredSpeakers = /^(?:авторськ[аі] ремарк[аи]|ремарка|примітка|опис|дійові особи|действующие лица|персонажі|персонажи|место действия|час дії|місце дії|примечание|note|cast|time|place|setting|stage direction|warning|http|https|(?:ява|явление|сцена|scene|картина|дія|действие|акт|act)(?:\s+.*)?)$/iu;

function getSpeakers(text: string): string[] {
  const names = new Map<string, string>();
  for (const line of text.split('\n')) {
    const match = speakerLabel.exec(line);
    if (!match) continue;
    const name = match[1].trim().replace(/\s+/gu, ' ');
    if (name.split(' ').length > 5 || ignoredSpeakers.test(name) || !/^\p{Lu}/u.test(name)) continue;
    const key = name.toLocaleLowerCase();
    if (!names.has(key)) names.set(key, name);
  }
  return [...names.values()];
}

export function analyzePlayText(text: string): {
  scenes: PlayScene[];
  characters: string[];
  detectedHeadings: boolean;
} {
  const original = text.replace(/^\uFEFF/u, '').replace(/\r\n?/gu, '\n').trim();
  if (!original) return { scenes: [], characters: [], detectedHeadings: false };

  const lines = original.split('\n');
  const candidates = lines.flatMap((line, index) => {
    const title = line.trim().replace(/^#{1,6}\s+/u, '');
    const isHeading = title.length <= 130 && (
      sectionHeading.test(title) || numberedHeading.test(title) ||
      dottedHeading.test(title) || wordHeading.test(title)
    );
    return isHeading ? [{ index, title }] : [];
  });
  // Acts are boundaries only when that act contains no finer scene headings.
  const headings = candidates.filter((section, i) => {
    if (!actHeading.test(section.title)) return true;
    let next = i + 1;
    while (next < candidates.length && !actHeading.test(candidates[next].title)) {
      if (!sectionHeading.test(candidates[next].title)) return false;
      next++;
    }
    return true;
  });

  const scenes = headings.length ? headings.map(({ title, index }, i) => {
    const source = lines.slice(i === 0 ? 0 : index, headings[i + 1]?.index).join('\n').trim();
    const speechText = lines.slice(index + 1, headings[i + 1]?.index).join('\n');
    return { title, text: source, characters: getSpeakers(speechText) };
  }) : [{ title: 'Сцена 1', text: original, characters: getSpeakers(original) }];

  const allNames = new Map<string, string>();
  for (const scene of scenes) {
    for (const name of scene.characters) {
      const key = name.toLocaleLowerCase();
      if (!allNames.has(key)) allNames.set(key, name);
    }
  }
  return { scenes, characters: [...allNames.values()], detectedHeadings: headings.length > 0 };
}

