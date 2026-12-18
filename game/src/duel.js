// Emberfall Duels — turn flow, clash resolution and table rendering.
// One readable decision every turn: break the Warden's telegraphed
// intent with the counter-element, race it with raw power, or spend
// the turn on rites and take the hit behind a shield.

import { ELEMENTS, advantage, buildDeck, cardLabel, mulberry32, shuffleDeck } from "./deck.js";
import { chooseIntent, wardenTaunt } from "./warden.js";
import { playBreakSound, playCardSound, playEndSound, playHurtSound } from "./sound.js";

const MAX_HP = 30;
const HAND_SIZE = 5;

const state = {
  phase: "title", // title | play | win | lose
  turn: 1,
  playerHp: MAX_HP,
  wardenHp: MAX_HP,
  shield: 0,
  energy: 3,
  deck: [],
  hand: [],
  discard: [],
  intent: null,
  streakElement: null,
  streak: 0,
  lastPlayerElement: null,
  log: [],
  floaters: [],
  rng: mulberry32(Date.now() % 2147483647),
};

const $ = (id) => document.getElementById(id);

function logLine(text) {
  state.log.unshift(text);
  state.log = state.log.slice(0, 4);
}

function floater(text, side, kind) {
  state.floaters.push({ text, side, kind, id: Date.now() + Math.random() });
  setTimeout(() => { state.floaters = state.floaters.filter((f) => f.text !== text); render(); }, 1200);
}

function drawCards(count) {
  for (let i = 0; i < count; i++) {
    if (state.deck.length === 0) {
      state.deck = shuffleDeck(state.discard.splice(0), state.rng);
      if (state.deck.length === 0) return;
      logLine("The discard pile is reshuffled into a new deck.");
    }
    if (state.hand.length < 7) state.hand.push(state.deck.pop());
  }
}

function energyForTurn(turn) {
  return Math.min(3 + Math.floor((turn - 1) / 2), 6);
}

export function newGame(seed) {
  state.rng = mulberry32(seed ?? (Date.now() % 2147483647));
  state.phase = "play";
  state.turn = 1;
  state.playerHp = MAX_HP;
  state.wardenHp = MAX_HP;
  state.shield = 0;
  state.energy = energyForTurn(1);
  state.deck = shuffleDeck(buildDeck(), state.rng);
  state.hand = [];
  state.discard = [];
  state.streakElement = null;
  state.streak = 0;
  state.lastPlayerElement = null;
  state.log = [];
  state.intent = chooseIntent(1, null, state.rng);
  drawCards(HAND_SIZE);
  logLine("The Warden raises its first intent. Break the guard, or brace.");
  render();
}

function checkEnd() {
  if (state.wardenHp <= 0) {
    state.phase = "win";
    playEndSound(true);
  } else if (state.playerHp <= 0) {
    state.phase = "lose";
    playEndSound(false);
  }
  return state.phase !== "play";
}

export function playCard(index) {
  if (state.phase !== "play") return;
  const card = state.hand[index];
  if (!card || card.cost > state.energy) return;
  state.hand.splice(index, 1);
  state.discard.push(card);
  state.energy -= card.cost;
  playCardSound(card.element);

  if (card.kind === "mend") {
    const healed = Math.min(card.power, MAX_HP - state.playerHp);
    state.playerHp += healed;
    floater(`+${healed}`, "player", "heal");
    logLine(`${card.name} restores ${healed} hearts.`);
  } else if (card.kind === "aegis") {
    state.shield += card.power;
    floater(`shield ${state.shield}`, "player", "shield");
    logLine(`${card.name} banks ${card.power} shield.`);
  } else if (card.kind === "surge") {
    drawCards(2);
    state.energy += 1;
    logLine(`${card.name}: two cards drawn, energy surges.`);
  } else {
    resolveStrike(card);
  }
  if (!checkEnd()) render();
  else render();
}

function resolveStrike(card) {
  const intent = state.intent;
  const adv = advantage(card.element, intent.element);
  if (state.streakElement === card.element) state.streak += 1;
  else { state.streakElement = card.element; state.streak = 1; }
  const combo = Math.min(state.streak - 1, 3);
  let damage = card.power + combo;
  if (adv > 0) damage += 3;
  if (adv < 0) damage = Math.max(1, damage - 2);
  state.lastPlayerElement = card.element;

  state.wardenHp -= damage;
  floater(`-${damage}`, "warden", adv > 0 ? "crit" : "hit");
  if (!intent.broken) {
    intent.guard -= damage;
    if (intent.guard <= 0) {
      intent.broken = true;
      playBreakSound();
      logLine(`${card.name} deals ${damage} and SHATTERS the intent — no counterattack!`);
      return;
    }
  }
  if (state.streak === 3) {
    state.energy += 1;
    logLine("Combo x3 — the chain refunds 1 energy.");
  }
  const note = adv > 0 ? " Counter-element, +3!" : adv < 0 ? " Weak into its element, -2." : "";
  const comboNote = combo > 0 ? ` Combo x${state.streak}, +${combo}.` : "";
  logLine(`${card.name} deals ${damage}.${note}${comboNote} Guard left: ${Math.max(intent.guard, 0)}.`);
}

export function endTurn() {
  if (state.phase !== "play") return;
  const intent = state.intent;
  if (!intent.broken) {
    const blocked = Math.min(state.shield, intent.power);
    const taken = intent.power - blocked;
    state.shield -= blocked;
    state.playerHp -= taken;
    if (taken > 0) { floater(`-${taken}`, "player", "hit"); playHurtSound(); }
    logLine(blocked > 0
      ? `${intent.name} lands for ${intent.power}; shield absorbs ${blocked}.`
      : `${intent.name} lands for ${intent.power}.`);
  } else {
    logLine("The broken intent fizzles into harmless ash.");
  }
  if (checkEnd()) { render(); return; }
  state.turn += 1;
  state.energy = energyForTurn(state.turn);
  state.intent = chooseIntent(state.turn, state.lastPlayerElement, state.rng, state.wardenHp);
  drawCards(Math.max(0, HAND_SIZE - state.hand.length));
  render();
}

export function drawForEnergy() {
  if (state.phase !== "play" || state.energy < 1 || state.hand.length >= 7) return;
  state.energy -= 1;
  drawCards(1);
  logLine("You spend 1 energy to draw a card.");
  render();
}

// ---- rendering -------------------------------------------------------

function hearts(hp) {
  const filled = Math.max(0, Math.round(hp / 3));
  return "♥".repeat(filled) + "♡".repeat(Math.max(0, 10 - filled));
}

function cardHtml(card, index) {
  const el = ELEMENTS[card.element];
  const playable = state.phase === "play" && card.cost <= state.energy;
  const adv = card.kind === "strike" && state.intent
    ? advantage(card.element, state.intent.element) : 0;
  const badge = adv > 0 ? `<span class="badge good">COUNTER +3</span>`
    : adv < 0 ? `<span class="badge bad">WEAK -2</span>` : "";
  return `<button class="card ${playable ? "playable" : "dim"}" data-index="${index}"
      style="--c:${el.color};--deep:${el.deep}" ${playable ? "" : "disabled"}>
    <span class="cost">${card.cost}</span>
    <span class="glyph">${el.glyph}</span>
    <span class="cname">${card.name}</span>
    <span class="celement">${el.name}</span>
    <span class="cpower">${cardLabel(card)}</span>
    ${badge}
    <span class="cflavour">${card.flavour}</span>
    <span class="key">${index + 1}</span>
  </button>`;
}

function intentHtml() {
  const intent = state.intent;
  if (!intent) return "";
  const el = ELEMENTS[intent.element];
  const guardPct = Math.max(0, Math.round((intent.guard / intent.guardMax) * 100));
  return `<div class="intent ${intent.broken ? "broken" : ""}" style="--c:${el.color};--deep:${el.deep}">
    <div class="intent-head"><span class="glyph big">${el.glyph}</span>
      <div><div class="cname">${intent.name}</div>
      <div class="celement">Warden intent · ${el.name}</div></div>
      <div class="intent-power">${intent.broken ? "BROKEN" : `hits ${intent.power}`}</div></div>
    <div class="guardbar"><div class="guardfill" style="width:${guardPct}%"></div></div>
    <div class="guardlabel">${intent.broken
      ? "Intent shattered — the Warden cannot strike this turn."
      : `Break the guard: ${Math.max(intent.guard, 0)} / ${intent.guardMax} damage stops the attack.`}</div>
  </div>`;
}

function floatersHtml(side) {
  return state.floaters.filter((f) => f.side === side)
    .map((f) => `<span class="floater ${f.kind}">${f.text}</span>`).join("");
}

export function render() {
  const app = $("app");
  if (state.phase === "title") {
    app.innerHTML = `<section class="screen title-screen">
      <div class="embers" aria-hidden="true">${"<i></i>".repeat(18)}</div>
      <p class="kicker">A DUEL OF FOUR ELEMENTS</p>
      <h1>EMBERFALL<br>DUELS</h1>
      <p class="tagline">Face the Warden of Cinders. It shows its hand —
        every turn, one telegraphed intent. Break its guard with the
        counter-element, chain combos, and drain its 30 hearts first.</p>
      <div class="cycle">
        <span style="--c:#ff7a3c">▲ Fire</span> burns
        <span style="--c:#7ed957">◆ Leaf</span> drinks
        <span style="--c:#4cc9f0">● Tide</span> quenches
        <span style="--c:#ff7a3c">▲ Fire</span> ·
        <span style="--c:#c9b8a3">■ Stone</span> answers all
      </div>
      <button class="big-button" id="start">Begin the duel</button>
      <p class="hint">Click a card or press 1–7 · E ends the turn · D draws for 1 energy</p>
    </section>`;
    $("start").addEventListener("click", () => newGame());
    return;
  }
  if (state.phase === "win" || state.phase === "lose") {
    const won = state.phase === "win";
    app.innerHTML = `<section class="screen end-screen ${won ? "won" : "lost"}">
      <p class="kicker">${won ? "THE FURNACE GOES DARK" : "THE ASH CLAIMS ANOTHER"}</p>
      <h1>${won ? "VICTORY" : "DEFEAT"}</h1>
      <p class="tagline">${won
        ? `The Warden of Cinders crumbles on turn ${state.turn}. You kept ${state.playerHp} of 30 hearts.`
        : `Your last heart gutters out on turn ${state.turn}. The Warden kept ${state.wardenHp} of 30 hearts.`}</p>
      <div class="final-score">
        <div>You<span>${Math.max(state.playerHp, 0)} ♥</span></div>
        <div>Warden<span>${Math.max(state.wardenHp, 0)} ♥</span></div>
        <div>Turns<span>${state.turn}</span></div>
      </div>
      <button class="big-button" id="again">Duel again</button>
    </section>`;
    $("again").addEventListener("click", () => newGame());
    return;
  }
  app.innerHTML = `<section class="table">
    <header class="duellist warden-side">
      <div class="portrait warden-portrait" aria-hidden="true">♜</div>
      <div class="duellist-info">
        <div class="dname">Warden of Cinders ${floatersHtml("warden")}</div>
        <div class="hearts warden-hearts">${hearts(state.wardenHp)}</div>
        <div class="taunt">${wardenTaunt(state.turn, state.wardenHp, state.playerHp)}</div>
      </div>
      <div class="hp-number">${Math.max(state.wardenHp, 0)}<small>/30 ♥</small></div>
    </header>
    ${intentHtml()}
    <div class="midline">
      <span>Turn ${state.turn}</span>
      <span class="combo">${state.streak > 1 ? `Combo x${state.streak} ${ELEMENTS[state.streakElement].name}` : "Chain one element for combo damage"}</span>
      <span>Deck ${state.deck.length} · Discard ${state.discard.length}</span>
    </div>
    <div class="log">${state.log.map((line) => `<p>${line}</p>`).join("")}</div>
    <header class="duellist player-side">
      <div class="portrait player-portrait" aria-hidden="true">♞</div>
      <div class="duellist-info">
        <div class="dname">You, the Ember Duellist ${floatersHtml("player")}</div>
        <div class="hearts player-hearts">${hearts(state.playerHp)}</div>
        <div class="taunt">${state.shield > 0 ? `Shield banked: ${state.shield}` : "No shield banked."}</div>
      </div>
      <div class="hp-number">${Math.max(state.playerHp, 0)}<small>/30 ♥</small></div>
      <div class="energy" title="Energy">${"◆".repeat(state.energy)}${"◇".repeat(Math.max(0, energyForTurn(state.turn) - state.energy))}<small>energy</small></div>
    </header>
    <div class="hand">${state.hand.map(cardHtml).join("")}</div>
    <div class="actions">
      <button class="action" id="draw" ${state.energy < 1 ? "disabled" : ""}>Draw a card · 1 energy (D)</button>
      <button class="action primary" id="end">End turn (E)</button>
    </div>
  </section>`;
  app.querySelectorAll(".card").forEach((node) => {
    node.addEventListener("click", () => playCard(Number(node.dataset.index)));
  });
  $("draw").addEventListener("click", drawForEnergy);
  $("end").addEventListener("click", endTurn);
}

// Deterministic demo states so screenshots are real renders of this
// exact code: #table, #win and #lose stage a mid-duel moment.
export function stageDemo(hash) {
  if (hash === "#table") {
    newGame(20261218);
    state.turn = 4;
    state.playerHp = 23;
    state.wardenHp = 19;
    state.shield = 4;
    state.energy = 4;
    state.intent = { element: "leaf", name: "Thorn Census", power: 8, guard: 7, guardMax: 11, broken: false };
    state.streakElement = "fire";
    state.streak = 2;
    logLine("Cinder Lance deals 10. Counter-element, +3! Guard left: 7.");
    render();
  } else if (hash === "#win") {
    newGame(7);
    state.turn = 9; state.playerHp = 14; state.wardenHp = 0; state.phase = "win";
    render();
  } else if (hash === "#lose") {
    newGame(7);
    state.turn = 11; state.playerHp = 0; state.wardenHp = 9; state.phase = "lose";
    render();
  } else {
    state.phase = "title";
    render();
  }
}

document.addEventListener("keydown", (event) => {
  if (state.phase === "title" && (event.key === "Enter" || event.key === " ")) newGame();
  else if ((state.phase === "win" || state.phase === "lose") && event.key === "Enter") newGame();
  else if (state.phase === "play") {
    const n = Number(event.key);
    if (n >= 1 && n <= 7) playCard(n - 1);
    else if (event.key.toLowerCase() === "e") endTurn();
    else if (event.key.toLowerCase() === "d") drawForEnergy();
  }
});

stageDemo(window.location.hash);
