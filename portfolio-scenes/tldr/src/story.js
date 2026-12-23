// The brackets are the exact output of tldr's extractKeywordHighlightSpans() on tools/story.txt.
// Re-check with tools/phrases.mjs. Nothing here was picked by hand.
export const TITLE = 'The passenger';
export const NOTE = 'A fictional flight';
export const STORY = [
  'I carried my [small plane] out over the [wet grass], and I looked up at the [grey sky] for longer than I needed to.',
  '[Full throttle]. It pulled away from me and climbed. At once we were doing this together: I moved, and it followed.',
  'Then a [sudden gust] came through. The [left wing] dropped, and before I had decided what to do about it, it was already getting away from my [slow thumbs].',
  'But I had hidden a [tiny computer] in there, between the [receiver] and the [servos]. It had listened to everything I ever asked for, and passed it along without complaining.',
  'Now it spoke up. A [quick correction], a [small shiver], [steady wings]. It was over so fast that I was still leaning, as if that would help.',
  'So I let go. [No] [hands]. It flew on by itself, and I stood there and watched, a [happy passenger] who had never left the [ground].',
];

// One entry per word: { text, key, id } where id groups the words of a phrase.
let id = 0;
export const WORDS = STORY.map((p) => {
  const out = []; let key = 0;
  for (const raw of p.replace(/\] \[/g, ' ').split(' ')) {
    if (raw.startsWith('[')) key = ++id;
    const close = raw.indexOf(']'), text = raw.replace(/[[\]]/g, '');
    // `len` is how many characters of this word belong to the phrase (punctuation stays outside it)
    out.push({ text, key, len: key ? (close < 0 ? text.length : close - (raw[0] === '[' ? 1 : 0)) : 0 });
    if (close >= 0) key = 0;
  }
  return out;
});
export const COUNT = { all: WORDS.flat().length, key: WORDS.flat().filter((w) => w.key).length };
