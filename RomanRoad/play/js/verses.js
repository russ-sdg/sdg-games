// The four verses (suits) in the order of the Roman Road, and the four decks. The words are what is printed on each card,
// with the verse's own punctuation, so reading them in order gives the verse. `color` is the colour on the card; `glow`
// is a lighter tone of it for the dark reading panel.
export const SUITS = [
  { id: 'rom-3-23', ref: 'Romans 3:23', short: 'Rom 3:23', color: '#e2222a', glow: '#ff7d83', name: 'red', icon: 'apple',
    words: ['For', 'all', 'have', 'sinned', 'and fall', 'short of', 'the glory', 'of God.'] },
  { id: 'rom-6-23', ref: 'Romans 6:23', short: 'Rom 6:23', color: '#ee8a1f', glow: '#ffb04d', name: 'orange', icon: 'arrows',
    words: ['For the wages', 'of sin is death,', 'but the', 'free gift', 'of God', 'is eternal life', 'in Christ Jesus', 'our Lord.'] },
  { id: 'rom-5-8', ref: 'Romans 5:8', short: 'Rom 5:8', color: '#2a50e6', glow: '#8aa6ff', name: 'blue', icon: 'cross',
    words: ['But God', 'commends', 'his own love', 'toward us,', 'in that', 'while we were', 'yet sinners,', 'Christ died for us.'] },
  { id: 'rom-10-13', ref: 'Romans 10:13', short: 'Rom 10:13', color: '#2f9c64', glow: '#5fdc9a', name: 'green', icon: 'life ring',
    words: ['For,', '“Whoever', 'will call', 'on the name', 'of the Lord', 'will', 'be', 'saved.”'] },
];
export const verseText = (s) => SUITS[s].words.join(' ');
export const faceSrc = (s, n) => `../../assets/rr-web/play/faces/${SUITS[s].id}-${n}.webp`;

// The four decks, told apart by the colour and icon on the back: the four gospel writers.
export const DECKS = [
  { id: 'man', writer: 'Matthew', creature: 'man', color: '#2f9c64' },
  { id: 'lion', writer: 'Mark', creature: 'lion', color: '#ee8a1f' },
  { id: 'ox', writer: 'Luke', creature: 'ox', color: '#e2222a' },
  { id: 'eagle', writer: 'John', creature: 'eagle', color: '#2a9fd6' },
];
export const backSrc = (deckId) => `../../assets/rr-web/play/back-${deckId}.webp`;
