// The nine fruit of the Spirit (Galatians 5:22-23), as printed on the cards, and the twelve Fruit Basket cards.
export const FRUITS = ['love', 'joy', 'peace', 'patience', 'kindness', 'goodness', 'faithfulness', 'gentleness', 'selfcontrol'];
export const NAME = { love: 'Love', joy: 'Joy', peace: 'Peace', patience: 'Patience', kindness: 'Kindness', goodness: 'Goodness', faithfulness: 'Faithfulness', gentleness: 'Gentleness', selfcontrol: 'Self-Control' };
// The colour of each fruit's name on its card.
export const COLOR = { love: '#e52e3e', joy: '#e0b000', peace: '#f59332', patience: '#6d51ba', kindness: '#e35661', goodness: '#4f9a58', faithfulness: '#917739', gentleness: '#6b3072', selfcontrol: '#e8767a' };
export const cardSrc = (f) => `../../assets/fruity/${f}-320.webp`;
export const iconSrc = (f) => `../../assets/fruity/play/icon-${f}.webp`;
export const BACK = '../../assets/fruity/play/back.webp';

// The 12 baskets. Baskets 1, 4 and 8 are the three printed in the example game on the product page (and pictured on
// the site). The other nine are not written down anywhere we have, so they are filled in so that each fruit is on four
// baskets (12 baskets x 3 = 36 = the 36 Fruit cards). Change them here if the printed set differs.
export const BASKETS = [
  ['love', 'joy', 'peace'],                  // 1 (printed)
  ['kindness', 'gentleness', 'selfcontrol'],
  ['kindness', 'gentleness', 'peace'],
  ['love', 'patience', 'faithfulness'],      // 4 (printed)
  ['kindness', 'selfcontrol', 'patience'],
  ['kindness', 'patience', 'goodness'],
  ['gentleness', 'selfcontrol', 'love'],
  ['joy', 'goodness', 'faithfulness'],       // 8 (printed)
  ['gentleness', 'selfcontrol', 'joy'],
  ['peace', 'goodness', 'faithfulness'],
  ['peace', 'patience', 'faithfulness'],
  ['goodness', 'love', 'joy'],
];
