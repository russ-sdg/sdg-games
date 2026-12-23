// The board: change numbers, spaces and positions HERE and the rules, the computer players and the drawing all follow.
// x, y are pixels on the 1248 x 832 draft board art (the space positions are the draft's own).
export const KINGDOMS = {
  egypt:   { name: 'Egypt',   theme: 'Emergence',   dir: 'up',   die: 'yellow', color: '#e0a100', dark: '#8a5f00', light: '#fff0bd' },
  assyria: { name: 'Assyria', theme: 'Conquest',    dir: 'down', die: 'blue',   color: '#1f64b0', dark: '#174a83', light: '#dfeafa' },
  babylon: { name: 'Babylon', theme: 'Captivity',   dir: 'down', die: 'green',  color: '#1f7a36', dark: '#175c29', light: '#d9efd6' },
  persia:  { name: 'Persia',  theme: 'Restoration', dir: 'up',   die: 'red',    color: '#a81f1f', dark: '#861616', light: '#fbd9cf' },
};
export const KEYS = Object.keys(KINGDOMS);

// Each journey in order, start to finish: [number, place id]. A place on two or more journeys is a crossroad.
export const ROUTES = {
  egypt:   [[4, 'nile-valley'], [5, 'goshen'], [6, 'sinai'], [7, 'south-canaan'], [8, 'jerusalem'], [9, 'megiddo'], [10, 'syria'], [11, 'carchemish']],
  assyria: [[11, 'nineveh'], [10, 'upper-meso'], [9, 'carchemish'], [8, 'damascus'], [7, 'samaria'], [6, 'jerusalem'], [5, 'delta'], [4, 'thebes']],
  babylon: [[9, 'babylon'], [8, 'mesopotamia'], [7, 'nineveh'], [6, 'carchemish'], [5, 'riblah'], [4, 'jerusalem']],
  persia:  [[3, 'persia-home'], [4, 'susa'], [5, 'media'], [6, 'tigris'], [7, 'babylon'], [8, 'euphrates'], [9, 'syria'], [10, 'jerusalem']],
};

// label: [text lines, dx, dy, anchor] from the middle of the space. at: where each kingdom's number sits inside a crossroad.
export const PLACES = {
  'nile-valley':  { name: 'Nile Valley', x: 254, y: 678, label: [['NILE', 'VALLEY'], -27, -2, 'end'] },
  goshen:         { name: 'Goshen', x: 283, y: 574, label: [['GOSHEN'], -26, 4, 'end'] },
  sinai:          { name: 'Sinai', x: 406, y: 661, label: [['SINAI'], -25, -16, 'end'] },
  'south-canaan': { name: 'Southern Canaan', x: 408, y: 596, label: [['SOUTHERN', 'CANAAN'], -25, -3, 'end'] },
  megiddo:        { name: 'Megiddo', x: 495, y: 408, label: [['MEGIDDO'], -16, -20, 'end'] },
  'upper-meso':   { name: 'Upper Mesopotamia', x: 752, y: 246, label: [['UPPER', 'MESOPOTAMIA'], 0, -38, 'middle'] },
  damascus:       { name: 'Damascus', x: 608, y: 418, label: [['DAMASCUS'], 26, 5, 'start'] },
  samaria:        { name: 'Samaria', x: 459, y: 453, label: [['SAMARIA'], -26, 4, 'end'] },
  delta:          { name: 'Nile Delta', x: 285, y: 510, label: [['NILE DELTA'], -4, -27, 'middle'] },
  thebes:         { name: 'Thebes', x: 342, y: 736, label: [['THEBES'], 30, 6, 'start'] },
  mesopotamia:    { name: 'Mesopotamia', x: 843, y: 376, label: [['MESOPOTAMIA'], -27, 4, 'end'] },
  riblah:         { name: 'Riblah', x: 578, y: 366, label: [['RIBLAH'], -25, 3, 'end'] },
  'persia-home':  { name: 'Persian homeland', x: 1178, y: 575, label: [['PERSIAN', 'HOMELAND'], 6, -40, 'middle'] },
  susa:           { name: 'Susa', x: 1029, y: 491, label: [['SUSA'], -26, 5, 'end'] },
  media:          { name: 'Media', x: 1018, y: 376, label: [['MEDIA'], 26, 5, 'start'] },
  tigris:         { name: 'Tigris region', x: 925, y: 379, label: [['TIGRIS', 'REGION'], 0, -40, 'middle'] },
  euphrates:      { name: 'Euphrates corridor', x: 772, y: 420, label: [['EUPHRATES', 'CORRIDOR'], -14, 37, 'middle'] },
  jerusalem:      { name: 'Jerusalem', x: 465, y: 541, r: 45, label: [['JERUSALEM'], 54, 5, 'start'], at: { assyria: [-19, -18], persia: [20, -17], egypt: [-19, 19], babylon: [20, 21] } },
  syria:          { name: 'Syria', x: 571, y: 308, r: 32, label: [['SYRIA'], -38, -4, 'end'], at: { egypt: [-15, 0], persia: [15, 0] } },
  carchemish:     { name: 'Carchemish', x: 665, y: 278, r: 40, label: [['CARCHEMISH'], -14, -47, 'middle'], at: { egypt: [-18, 11], assyria: [0, -22], babylon: [19, 11] } },
  nineveh:        { name: 'Nineveh', x: 834, y: 287, r: 32, label: [['NINEVEH'], 40, 5, 'start'], at: { assyria: [-15, 0], babylon: [15, 0] } },
  babylon:        { name: 'Babylon', x: 856, y: 470, r: 32, label: [['BABYLON'], 0, 51, 'middle'], at: { babylon: [-15, 0], persia: [15, 0] } },
};

// place id -> { kingdom: index along its journey }
export const ON = {};
for (const k of KEYS) ROUTES[k].forEach(([, id], i) => { (ON[id] = ON[id] || {})[k] = i; });
export const isCrossroad = (id) => Object.keys(ON[id]).length > 1;
export const numberOf = (k, id) => ROUTES[k][ON[id][k]][0];
export const lastOf = (k) => ROUTES[k].length - 1;

// Rivers that the draft art's routes covered, redrawn by the game (same pixel coordinates).
export const RIVERS = [
  'M283 557 L282 590 L270 627 L255 663 L262 693 L277 710 L300 740 L320 760 L340 764 L342 775 L331 794',                                       // Nile
  'M582 252 L588 270 L586 288 L596 304 L625 303 L650 304 L668 325 L690 345 L704 370 L727 370 L752 377 L770 393 L800 412 L822 427 L838 442 L845 462 L850 492 L862 508 L890 522 L913 530 L938 537', // Euphrates
  'M763 263 L777 273 L790 290 L798 310 L805 337 L817 353 L823 383 L840 400 L843 430 L860 447 L900 458 L913 453 L938 465 L958 492 L972 525 L995 555',   // Tigris
  'M480 440 L478 460 L479 480 L477 496',                                                                                                       // Jordan
];
