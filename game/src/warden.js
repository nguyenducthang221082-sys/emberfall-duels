// The Warden of Cinders — an opponent you can read and counter.
// Every turn it telegraphs one intent card face up: its element, the
// damage it will deal, and the guard you must break to stop it.

const INTENT_NAMES = {
  fire:  ["Coalbrand", "Furnace Breath", "Ashfall Decree"],
  leaf:  ["Rootgrasp", "Thorn Census", "The Green Debt"],
  tide:  ["Blackwater Toll", "Cold Summons", "The Drowning Bell"],
  stone: ["Granite Sentence", "Quarry Tax", "The Slow Avalanche"],
};

const ELEMENT_ORDER = ["fire", "leaf", "tide", "stone"];

// The Warden adapts: it favours the element that beats whatever the
// player leaned on last turn, so spamming one suit gets punished.
export function chooseIntent(turn, lastPlayerElement, rng, wardenHp = 30) {
  let element;
  const counter = { fire: "tide", leaf: "fire", tide: "leaf", stone: null };
  if (lastPlayerElement && counter[lastPlayerElement] && rng() < 0.55) {
    element = counter[lastPlayerElement];
  } else {
    element = ELEMENT_ORDER[Math.floor(rng() * ELEMENT_ORDER.length)];
  }
  const scale = Math.min(turn - 1, 8);
  const enrage = wardenHp <= 10 ? 2 : 0; // a cornered Warden hits harder
  const power = 5 + Math.floor(scale * 0.9) + Math.floor(rng() * 3) + enrage;
  const guard = 6 + scale + Math.floor(rng() * 4);
  const names = INTENT_NAMES[element];
  return {
    element,
    name: names[Math.floor(rng() * names.length)],
    power,
    guard,
    guardMax: guard,
    broken: false,
  };
}

export function wardenTaunt(turn, wardenHp, playerHp) {
  if (wardenHp <= 8) return "“Impossible. The coals… remember you.”";
  if (playerHp <= 8) return "“Kneel. The ash is soft.”";
  if (turn === 1) return "“Another spark comes to be stamped out.”";
  if (turn % 4 === 0) return "“The furnace does not tire. Do you?”";
  return "“Show me your element, little duellist.”";
}
