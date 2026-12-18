// Emberfall Duels — card definitions and deck building.
// Four elements in a readable cycle: Fire burns Leaf, Leaf drinks Tide,
// Tide quenches Fire. Stone answers everything, slowly and at a price.

export const ELEMENTS = {
  fire:  { name: "Fire",  glyph: "▲", beats: "leaf",  color: "#ff7a3c", deep: "#7a2408" },
  leaf:  { name: "Leaf",  glyph: "◆", beats: "tide",  color: "#7ed957", deep: "#1e4d14" },
  tide:  { name: "Tide",  glyph: "●", beats: "fire",  color: "#4cc9f0", deep: "#0d3a52" },
  stone: { name: "Stone", glyph: "■", beats: null,    color: "#c9b8a3", deep: "#4a3f30" },
  rite:  { name: "Rite",  glyph: "✦", beats: null,    color: "#ffd166", deep: "#5c4303" },
};

// advantage(a, b): +1 when a beats b, -1 when b beats a, else 0.
// Stone never wins the cycle and never loses it: it is the blunt answer.
export function advantage(a, b) {
  if (a === "stone" || b === "stone" || a === b) return 0;
  if (ELEMENTS[a] && ELEMENTS[a].beats === b) return 1;
  if (ELEMENTS[b] && ELEMENTS[b].beats === a) return -1;
  return 0;
}

const STRIKES = [
  // [element, name, power, cost, copies, flavour]
  ["fire",  "Ember Jab",     4, 1, 3, "A spark with opinions."],
  ["fire",  "Cinder Lance",  7, 2, 2, "It arrives already burning."],
  ["fire",  "Pyrefall",     11, 3, 1, "The sky, briefly, is fire."],
  ["leaf",  "Thorn Flick",   4, 1, 3, "Small, green, personal."],
  ["leaf",  "Vine Lash",     7, 2, 2, "The garden fights back."],
  ["leaf",  "Oldroot Slam", 11, 3, 1, "A century lands at once."],
  ["tide",  "Spray Cut",     4, 1, 3, "Cold enough to sting."],
  ["tide",  "Undertow",      7, 2, 2, "It pulls the floor away."],
  ["tide",  "Drownbell",    11, 3, 1, "You hear it under water."],
  ["stone", "Pebble Oath",   5, 1, 2, "Sworn on something solid."],
  ["stone", "Quarry Fist",   8, 2, 2, "No cycle. No mercy."],
  ["stone", "Mountain Verdict", 12, 4, 1, "The mountain has decided."],
];

const RITES = [
  // [kind, name, amount, cost, copies, flavour]
  ["mend",   "Ashen Mend",    6, 2, 2, "Warmth, remembered."],
  ["aegis",  "Cinder Aegis",  7, 1, 2, "A shield of banked coals."],
  ["surge",  "Kindling Surge", 2, 0, 2, "Draw two. Burn brighter."],
];

let nextId = 1;

export function buildDeck() {
  const deck = [];
  for (const [element, name, power, cost, copies, flavour] of STRIKES) {
    for (let i = 0; i < copies; i++) {
      deck.push({ id: nextId++, kind: "strike", element, name, power, cost, flavour });
    }
  }
  for (const [kind, name, amount, cost, copies, flavour] of RITES) {
    for (let i = 0; i < copies; i++) {
      deck.push({ id: nextId++, kind, element: "rite", name, power: amount, cost, flavour });
    }
  }
  return deck;
}

// Deterministic shuffle so screenshot demo states are stable;
// a live game reseeds from the clock through shuffleDeck's rng argument.
export function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function shuffleDeck(deck, rng) {
  for (let i = deck.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [deck[i], deck[j]] = [deck[j], deck[i]];
  }
  return deck;
}

export function cardLabel(card) {
  if (card.kind === "strike") return `${card.power} power`;
  if (card.kind === "mend") return `heal ${card.power}`;
  if (card.kind === "aegis") return `shield ${card.power}`;
  return "draw 2, +1 energy";
}
