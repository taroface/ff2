// FF2 Mockup: Standalone Merged JS File (all data inline, copy-paste ready)
// Paste this as a .js file and include with <script src="..." ></script> in your HTML

// === All logic wrapped in DOMContentLoaded to avoid global namespace conflicts ===
document.addEventListener("DOMContentLoaded", () => {

// —— tiny markdown helper (global) ——
const md = s => s.replace(/\*\*(.*?)\*\*/g, "<b>$1</b>");

/* tiny markdown → <table> converter
   – converts **bold** inside cells
*/
function tableMDtoHTML(mdText) {
  if (!mdText.includes('|')) return md(mdText);   // fall back for non-tables

  const rows = mdText.trim().split('\n')
                     .filter(r => r.trim().startsWith('|'));

  let html = '<table class="look"><tbody>';

  rows.forEach(r => {
    // split & trim each cell
    const cells = r.split('|').slice(1, -1).map(c => c.trim());

    /* skip pure-dash separator rows like "-----" or "----:--" */
    const isSep = cells.every(c => /^:?-{3,}:?$/.test(c));
    if (isSep) return;

    html += '<tr>' +
            cells.map(c => `<td>${md(c)}</td>`).join('') +
            '</tr>';
  });

  html += '</tbody></table>';
  return html;
}

/* ---------------------------------------------------------------
 * canonical reference to the player as an “NPC-like” object
 * --------------------------------------------------------------- */
const PLAYER_ID    = 'you';
const PLAYER_EMOJI = '🫵';

const MOOD_THRESH = {
  death_low:      1,
  death_high:     3,
  violence_high:  4,
  tension_high:   6,
  enemies_low:    1,   // hostile NPC count
  enemies_high:   3,
  properties_low: 0,
  properties_high:3,
  agency_low:     3,
  agency_high:    8
};

function activeMoodKeys() {
  const hostileNpc = world.npcs.filter(n =>
    getRelation(PLAYER_ID, n.name) === RELATION.HOSTILE).length;

  return Object.keys(MOOD_THRESH).filter(key => {
    switch (key) {
      case 'death_low':   return world.deaths  >= MOOD_THRESH.death_low;
      case 'death_high':  return world.deaths  >= MOOD_THRESH.death_high;
      case 'violence_high':return world.violence >= MOOD_THRESH.violence_high;
      case 'tension_high': return world.tension  >= MOOD_THRESH.tension_high;
      case 'enemies_low':  return hostileNpc     >= MOOD_THRESH.enemies_low;
      case 'enemies_high': return hostileNpc     >= MOOD_THRESH.enemies_high;
      case 'properties_low': return world.properties <= MOOD_THRESH.properties_low;
      case 'properties_high':return world.properties >= MOOD_THRESH.properties_high;
      case 'agency_low':   return world.agency   <= MOOD_THRESH.agency_low;
      case 'agency_high':  return world.agency   >= MOOD_THRESH.agency_high;
      default: return false;
    }
  });
}

function playerObj() {
  return { name: PLAYER_ID, emoji: PLAYER_EMOJI };
}

/* human-readable target formatter */
function fmtTarget(npc, cls='') {
  if (!npc) return '';
  if (npc.name === PLAYER_ID) {
    return `${PLAYER_EMOJI} <b class="${cls}">you</b>`;
  }
  const extra = npc.bound && npc.boundItem ? ` ${npc.boundItem.emoji}` : '';
  return `${npc.emoji}${extra} <b>${npc.name}</b>`;
}

/* Stores “extra” bullets caused directly by the player this turn */
let playerExtraBullets = [];

let commandQueue = [];
// let autoTimer    = null;

// ✨ Inject input UI if it’s missing
if (!document.getElementById('player-cmd')) {
  const controls = document.createElement('div');
  controls.style.margin = '1em 0';
  controls.innerHTML = `
    <input id="player-cmd" type="text" placeholder="type a command…" style="width:60%;">
    <button id="submit-cmd">Do</button>
  `;
  document.body.insertBefore(controls, document.body.firstChild);

  // activate the listeners
  attachPlayerInputHandlers();
}

function attachPlayerInputHandlers () {
  const input  = document.getElementById("player-cmd");
  const button = document.getElementById("submit-cmd");

  const submit = () => {
    const txt = input.value.trim();
    if (!txt) return;

    commandQueue.push(txt);      // queue it
    autoMode = false;            // manual mode

    // ⛔ cancel any pending auto-turn
    // if (autoTimer) { clearTimeout(autoTimer); autoTimer = null; }

    if (!running) runStep();     // only starts if idle
    input.value = "";
  };

  button.addEventListener("click", submit);
  input.addEventListener("keydown", e => {
    if (e.key === "Enter") { e.preventDefault(); submit(); }
  });
}


// --- DATA TABLES: NPCs, Objects/Arms, Bullet Text, Mood ---

const NPC_TABLE = [
  { name: "man", emoji: "👨", carries: [] },
  { name: "woman", emoji: "👩", carries: [] },
  { name: "family", emoji: "⚛️", carries: [] },
  { name: "stranger", emoji: "🕴️", carries: [] },
  { name: "citizen", emoji: "🧍", carries: ["identity"] },
  { name: "immigrant", emoji: "🌱", carries: [] },
  { name: "patriot", emoji: "🏴‍☠️", carries: ["hat", "flag"] },
  { name: "tourist", emoji: "🧳", carries: ["map"] },
  { name: "alien", emoji: "👽", carries: ["ray gun", "gibberish"] },
  { name: "protester", emoji: "✊", carries: ["gum"] },
  { name: "agitator", emoji: "🔥", carries: ["Molotov cocktail"] },
  { name: "cop", emoji: "👮", carries: ["handcuffs", "shield", "baton", "donut"] },
  { name: "bounty hunter", emoji: "🥷", carries: ["mask"] },
  { name: "agent", emoji: "🕵️", carries: ["zip tie"] },
  { name: "entrepreneur", emoji: "💼", carries: ["elevator pitch"] },
  { name: "investor", emoji: "📈", carries: ["wallet"] },
  { name: "bot", emoji: "🤖", carries: [] },
  { name: "podcaster", emoji: "🗣️", carries: ["microphone"] },
  { name: "billionaire", emoji: "🤑", carries: [] },
  { name: "influencer", emoji: "🤳", carries: ["phone", "tripod", "livestream"] },
  { name: "contractor", emoji: "🛠️", carries: ["2x4"] },
  { name: "hacker", emoji: "💻", carries: ["password", "virus"] },
  { name: "journalist", emoji: "📰", carries: ["pen"] },
  { name: "whistleblower", emoji: "📤", carries: ["document"] },
  { name: "landlord", emoji: "🏢", carries: ["lease", "key"] },
  { name: "veteran", emoji: "🎖️", carries: ["bills"] },
  { name: "informant", emoji: "☎️", carries: [] },
  { name: "consultant", emoji: "🧠", carries: ["slide deck"] },
  { name: "ancestor", emoji: "🪦", carries: [] },
  { name: "volunteer", emoji: "🤝", carries: ["clipboard"] },
  { name: "coach", emoji: "🧢", carries: ["whistle"] },
  { name: "athlete", emoji: "🏃", carries: ["basketball"] },
  { name: "celebrity", emoji: "🌟", carries: ["disguise"] },
  { name: "follower", emoji: "🙇", carries: ["red pill", "pipe bomb"] },
  { name: "academic", emoji: "🎓", carries: ["critique"] },
  { name: "lone wolf", emoji: "🐺", carries: ["manifesto"] },
  { name: "organizer", emoji: "📢", carries: ["megaphone"] },
  { name: "avatar", emoji: "🧿", carries: [] },
  { name: "recruiter", emoji: "🤲", carries: ["offer"] },
  { name: "witness", emoji: "👁️", carries: ["proof"] },
  { name: "intern", emoji: "🧑‍💼", carries: [] },
  { name: "guard", emoji: "🛡️", carries: ["badge", "walkie-talkie"] },
  { name: "Doomsday prepper", emoji: "📦", carries: ["tin can", "bear mace"] },
  { name: "responder", emoji: "🚑", carries: ["gurney"] },
  { name: "chaperone", emoji: "🌂", carries: ["umbrella"] },
  { name: "oracle", emoji: "🔮", carries: ["cards"] },
  { name: "technocrat", emoji: "🦾", carries: ["prototype", "thread"] },
  { name: "lobbyist", emoji: "🤝", carries: ["bribe"] },
  { name: "courier", emoji: "🚴", carries: ["bike lock"] },
  { name: "librarian", emoji: "📚", carries: ["glasses"] },
  { name: "bureaucrat", emoji: "🗂️", carries: ["file"] },
  { name: "spokesperson", emoji: "🎤", carries: ["script"] },
  { name: "politician", emoji: "🎩", carries: ["thoughts", "prayers", "scandal"] },
  { name: "paparazzi", emoji: "🕶️", carries: ["camera"] },
  { name: "marketer", emoji: "🌀", carries: ["email"] },
  { name: "jury", emoji: "⚖️", carries: ["verdict"] },
  { name: "prosecutor", emoji: "👩‍⚖️", carries: ["subpoena"] },
  { name: "actor", emoji: "🎭", carries: ["dialogue"] },
  { name: "ghost", emoji: "👻", carries: ["ectoplasm"] },
  { name: "moderate", emoji: "😐", carries: [] },
  { name: "government", emoji: "🏛️", carries: ["tax"] },
  { name: "nation", emoji: "🏰", carries: ["myth"] }
];

// Objects you allow multiple copies of (e.g., bodies)
const ALLOW_DUPLICATE_OBJECTS = new Set(['body']);

// --------- Table of Arms/Objects (superset, deduped) -----------
const OBJECTS_TABLE = [
  { name: "body", emoji: "💀", heft: "", type: "projectile" },
  { name: "right", emoji: "👉", heft: "light", type: "" },
  { name: "freedom", emoji: "🦅", heft: "massive", type: "" },
  { name: "heritage", emoji: "🏛️", heft: "light", type: "" },
  { name: "tradition", emoji: "🕯️", heft: "", type: "bind" },
  { name: "destiny", emoji: "✨", heft: "", type: "" },
  { name: "identity", emoji: "🪪", heft: "", type: "bind" },
  { name: "meaning", emoji: "🌀", heft: "massive", type: "" },
  { name: "faith", emoji: "⭕", heft: "", type: "bind" },
  { name: "truth", emoji: "📜", heft: "", type: "" },
  { name: "logic", emoji: "🧠", heft: "", type: "bind" },
  { name: "love", emoji: "💘", heft: "", type: "projectile" },
  { name: "hate", emoji: "💢", heft: "", type: "projectile" },
  { name: "beliefs", emoji: "🧿", heft: "light", type: "" },
  { name: "speech", emoji: "🗣️", heft: "", type: "projectile" },
  { name: "vision", emoji: "👁️", heft: "massive", type: "" },
  { name: "division", emoji: "➗", heft: "", type: "" },
  { name: "feelings", emoji: "💭", heft: "light", type: "projectile" },
  { name: "vote", emoji: "🗳️", heft: "light", type: "projectile" },
  { name: "hope", emoji: "🕊️", heft: "", type: "" },
  { name: "dream", emoji: "🌙", heft: "light", type: "" },
  { name: "statue", emoji: "🗿", heft: "massive", type: "" },
  { name: "flagpole", emoji: "🎏", heft: "massive", type: "" },
  { name: "bottle", emoji: "🍾", heft: "", type: "projectile" },
  { name: "barricade", emoji: "🚧", heft: "", type: "" },
  { name: "fire extinguisher", emoji: "🧯", heft: "massive", type: "projectile" },
  { name: "rock", emoji: "🪨", heft: "", type: "" },
  { name: "brick", emoji: "🧱", heft: "", type: "projectile" },
  { name: "chair", emoji: "🪑", heft: "", type: "" },
  { name: "flag", emoji: "🚩", heft: "light", type: "projectile" },
  { name: "ammunition", emoji: "🎯", heft: "light", type: "projectile" },
  { name: "phone", emoji: "📱", heft: "", type: "projectile" },
  { name: "bike lock", emoji: "🔒", heft: "", type: "" },
  { name: "pepper spray", emoji: "🌶️", heft: "", type: "bind" },
  { name: "hatchet", emoji: "🪓", heft: "", type: "projectile" },
  { name: "virus", emoji: "🦠", heft: "", type: "bind" },
  { name: "debt", emoji: "💸", heft: "massive", type: "bind" },
  { name: "mask", emoji: "😷", heft: "", type: "bind" },
  { name: "warhead", emoji: "💣", heft: "massive", type: "projectile" },
  { name: "voice", emoji: "🎤", heft: "light", type: "" },
  { name: "reason", emoji: "🧾", heft: "", type: "projectile" },
  { name: "spear", emoji: "🗡️", heft: "", type: "projectile" },
  { name: "law", emoji: "⚖️", heft: "", type: "bind" },
  { name: "warrant", emoji: "📄", heft: "", type: "" },
  { name: "rope", emoji: "🪢", heft: "", type: "bind" },
  { name: "promise", emoji: "🤞", heft: "", type: "bind" },
  { name: "contract", emoji: "📑", heft: "", type: "bind" },
  { name: "red pill", emoji: "🔴", heft: "light", type: "projectile" },
  { name: "conspiracy", emoji: "👁️‍🗨️", heft: "", type: "bind" },
  { name: "NDA", emoji: "🤐", heft: "", type: "bind" },
  { name: "thoughts", emoji: "💭", heft: "light", type: "" },
  { name: "cash", emoji: "💵", heft: "", type: "projectile" },
  { name: "prayers", emoji: "🙏", heft: "light", type: "projectile" },
  { name: "bribe", emoji: "🤝", heft: "light", type: "projectile" },
  { name: "facts", emoji: "📊", heft: "", type: "projectile" },
  { name: "hat", emoji: "🎩", heft: "light", type: "" },
  { name: "handcuffs", emoji: "🔗", heft: "", type: "bind" },
  { name: "shield", emoji: "🛡️", heft: "", type: "" },
  { name: "baton", emoji: "🦯", heft: "", type: "" },
  { name: "verdict", emoji: "🔨", heft: "massive", type: "" },
  { name: "pen", emoji: "🖊️", heft: "light", type: "" },
  { name: "zip tie", emoji: "🪤", heft: "", type: "bind" },
  { name: "megaphone", emoji: "📣", heft: "", type: "" },
  { name: "bear mace", emoji: "🧴", heft: "", type: "bind" },
  { name: "2x4", emoji: "🪵", heft: "", type: "" },
  { name: "wallet", emoji: "👛", heft: "light", type: "projectile" },
  { name: "pipe bomb", emoji: "🧨", heft: "massive", type: "projectile" },
  { name: "camera", emoji: "📷", heft: "", type: "" },
  { name: "disinformation", emoji: "🧃", heft: "light", type: "" },
  { name: "baby oil", emoji: "🍼", heft: "light", type: "projectile" },
  { name: "Molotov cocktail", emoji: "🍷", heft: "", type: "projectile" },
  { name: "leftovers", emoji: "🍱", heft: "light", type: "projectile" },
  { name: "leash", emoji: "🦮", heft: "", type: "bind" },
  { name: "algorithm", emoji: "🧮", heft: "", type: "" },
  { name: "loophole", emoji: "🕳️", heft: "", type: "bind" },
  { name: "subpoena", emoji: "🧾", heft: "", type: "bind" },
  { name: "document", emoji: "📄", heft: "", type: "" },
  { name: "flashbang", emoji: "💥", heft: "", type: "projectile" },
  { name: "propaganda", emoji: "📢", heft: "", type: "" },
  { name: "cliche", emoji: "💤", heft: "", type: "" },
  { name: "drone", emoji: "🛸", heft: "", type: "projectile" },
  { name: "coupon", emoji: "🎟️", heft: "light", type: "projectile" },
  { name: "confession", emoji: "🗯️", heft: "massive", type: "" },
  { name: "livestream", emoji: "📺", heft: "", type: "" },
  { name: "manifesto", emoji: "📘", heft: "", type: "" },
  { name: "donation", emoji: "🫴", heft: "", type: "projectile" },
  { name: "decoy", emoji: "🦆", heft: "", type: "" },
  { name: "vibe", emoji: "✨", heft: "", type: "" },
  { name: "password", emoji: "🔐", heft: "", type: "projectile" },
  { name: "microphone", emoji: "🎙️", heft: "", type: "" },
  { name: "tin can", emoji: "🥫", heft: "light", type: "" },
  { name: "walkie-talkie", emoji: "📟", heft: "", type: "" },
  { name: "badge", emoji: "🛂", heft: "light", type: "projectile" },
  { name: "proof", emoji: "🔍", heft: "massive", type: "projectile" },
  { name: "offer", emoji: "👐", heft: "", type: "" },
  { name: "critique", emoji: "🧷", heft: "light", type: "" },
  { name: "disguise", emoji: "🥸", heft: "", type: "" },
  { name: "subpoena", emoji: "🧾", heft: "", type: "bind" },
  { name: "oath", emoji: "✋", heft: "", type: "bind" },
  { name: "basketball", emoji: "🏀", heft: "", type: "projectile" },
  { name: "whistle", emoji: "📯", heft: "", type: "" },
  { name: "painting", emoji: "🖼️", heft: "", type: "projectile" },
  { name: "clipboard", emoji: "📋", heft: "", type: "" },
  { name: "insult", emoji: "🤬", heft: "", type: "" },
  { name: "slide deck", emoji: "📽️", heft: "", type: "" },
  { name: "gurney", emoji: "🛏️", heft: "massive", type: "" },
  { name: "bills", emoji: "🧾", heft: "massive", type: "projectile" },
  { name: "myth", emoji: "🧙", heft: "", type: "" },
  { name: "tax", emoji: "🪙", heft: "", type: "projectile" },
  { name: "ectoplasm", emoji: "🫧", heft: "", type: "bind" },
  { name: "dialogue", emoji: "🗨️", heft: "light", type: "" },
  { name: "email", emoji: "📧", heft: "light", type: "" },
  { name: "scandal", emoji: "🔥", heft: "massive", type: "" },
  { name: "script", emoji: "📜", heft: "", type: "" },
  { name: "file", emoji: "🗂️", heft: "", type: "" },
  { name: "trust", emoji: "🫂", heft: "", type: "projectile" },
  { name: "glasses", emoji: "👓", heft: "", type: "" },
  { name: "prototype", emoji: "🛠️", heft: "massive", type: "" },
  { name: "cards", emoji: "🃏", heft: "", type: "projectile" },
  { name: "thread", emoji: "🧵", heft: "", type: "bind" },
  { name: "umbrella", emoji: "☂️", heft: "", type: "" },
  { name: "key", emoji: "🗝️", heft: "", type: "" },
  { name: "lease", emoji: "🧾", heft: "", type: "bind" },
  { name: "tripod", emoji: "📸", heft: "", type: "" },
  { name: "elevator pitch", emoji: "🪜", heft: "light", type: "" },
  { name: "hot dog", emoji: "🌭", heft: "light", type: "projectile" },
  { name: "donut", emoji: "🍩", heft: "", type: "projectile" },
  { name: "gibberish", emoji: "🤪", heft: "", type: "" },
  { name: "gum", emoji: "🍬", heft: "light", type: "projectile" },
  { name: "ray gun", emoji: "🔫", heft: "", type: "projectile" },
  { name: "map", emoji: "🗺️", heft: "", type: "" }
];

// === Bound-NPC token helpers ============================================
function createBoundToken(npc, holder){
  const YOU = (typeof PLAYER_ID !== 'undefined' ? PLAYER_ID : 'you');

  // 🚫 Never create a bound token for the player
  if (!npc || npc.name === YOU || npc.name.toLowerCase() === 'you') {
    return null;
  }

  // normal bound-NPC token
  const emoji = npc.boundItem ? `${npc.emoji} ${npc.boundItem.emoji}` : npc.emoji;
  const token = {
    name: npc.name,
    emoji,
    inWorld: false,
    heldBy: holder,        // 'you' or an NPC name
    type: 'projectile',
    isBoundNPC: true
  };
  world.objects.push(token);

  // put a string stub in holder's inventory so TAKE/STEAL sees it
  if (holder === 'you') {
    if (!world.player.inventory.includes(npc.name)) world.player.inventory.push(npc.name);
  } else {
    const h = world.npcs.find(n => n.name === holder);
    if (h && !h.inventory.includes(npc.name)) h.inventory.push(npc.name);
  }
  return token;
}
function findBoundTokenByName(name){
  const YOU = (typeof PLAYER_ID !== 'undefined' ? PLAYER_ID : 'you');
  if (!name) return null;
  const lc = String(name).toLowerCase();
  if (lc === 'you' || name === YOU) return null;          // 🚫 never return a player token
  return (world.objects || []).find(o => o.isBoundNPC && o.name.toLowerCase() === lc);
}
function transferBoundToken(name, newHolder){
  const tok = findBoundTokenByName(name);
  if (!tok) return null;
  tok.inWorld = false;
  tok.heldBy  = newHolder;
  // update inventories
  const prevHolder = newHolder === 'you'
    ? world.npcs.find(n => n.inventory.includes(name))
    : (world.player.inventory.includes(name) ? { name:'you', inventory:world.player.inventory } : null);
  if (prevHolder && prevHolder.inventory) {
    prevHolder.inventory = prevHolder.inventory.filter(n => n !== name);
  }
  if (newHolder === 'you') {
    if (!world.player.inventory.includes(name)) world.player.inventory.push(name);
  } else {
    const h = world.npcs.find(n => n.name === newHolder);
    if (h && !h.inventory.includes(name)) h.inventory.push(name);
  }
  return tok;
}
function dropBoundToken(name){
  const tok = findBoundTokenByName(name);
  if (!tok) return null;
  tok.inWorld = true;
  tok.heldBy  = null;
  // remove from inventories
  world.player.inventory = world.player.inventory.filter(n => n !== name);
  for (const n of world.npcs) n.inventory = n.inventory.filter(x => x !== name);
  return tok;
}
function removeBoundToken(name){
  world.objects = world.objects.filter(o => !(o && o.isBoundNPC && o.name === name));
  // clean any string stubs too
  world.player.inventory = world.player.inventory.filter(n => n !== name);
  for (const n of world.npcs) n.inventory = n.inventory.filter(x => x !== name);
}
// Is this bound NPC currently being held as a token by someone?
function isBoundHeld(npc) {
  if (!npc || !npc.bound) return false;

  // Preferred: use your token helpers if present
  if (typeof findBoundTokenByName === 'function') {
    const tok = findBoundTokenByName(npc.name);
    return !!(tok && tok.heldBy);   // held by 'you' or an NPC name
  }

  // Fallback: if you track tokens in world.boundTokens
  if (Array.isArray(world.boundTokens)) {
    const t = world.boundTokens.find(t => t.name === npc.name);
    return !!(t && t.heldBy);
  }

  // If we can't tell, default to "not held" so they can squirm
  return false;
}

// pretty-print an object or token
function fmtObject(objOrName){
  if (typeof objOrName === 'string'){
    const def = OBJECTS_TABLE.find(o => o.name === objOrName);
    return def ? `${def.emoji} <b>${def.name}</b>` : `<b>${objOrName}</b>`;
  }
  const e = objOrName.emoji || getObjectEmoji(objOrName.name);
  return `${e} <b>${objOrName.name}</b>`;
}

const BULLET_ACTIONS = [
  { type: "spawn", group: null, is: false, verbs: ["appears", "shows up", "wanders by", "is here", "passes by"], withObj: null },
  { type: "becoming sus", group: null, is: false, verbs: ["stares at", "squints at", "smirks at", "sizes up", "questions", "debates", "investigates", "vets", "interrogates", "inspects"], withObj: null },
  { type: "becoming friendly", group: null, is: false, verbs: ["salutes", "smiles at", "winks at", "nods at", "flatters", "praises", "applauds", "endorses", "hails", "courts"], withObj: null },
  { type: "apologize", group: 1, is: false, verbs: ["apologizes to", "sweet-talks", "coaxes", "cajoles"], withObj: null },
  { type: "reject apology", group: 1, is: false, verbs: ["ignores", "dismisses", "disregards", "rejects", "snubs", "brushes off", "scoffs at", "denies"], withObj: null },
  { type: "want (neutral/friendly)", group: 2, is: true, verbs: ["requesting"], withObj: null },
  { type: "want (sus/hostile)", group: 2, is: true, verbs: ["demanding"], withObj: null },
  { type: "take", group: 3, is: false, verbs: ["claims"], withObj: null },
  { type: "steal", group: 2, is: false, verbs: ["seizes", "snatches", "steals", "claws back"], withObj: null },
  { type: "added property", group: 2, is: false, verbs: ["owns"], withObj: null },
  { type: "harass (make sus)", group: null, is: false, verbs: ["warns", "threatens", "challenges", "accuses", "blames", "confronts", "intimidates", "taunts", "scolds"], withObj: null },
  { type: "harass (make hostile)", group: null, is: false, verbs: ["yells at", "screams at", "howls at", "swears at", "shouts at", "turns against", "barks at", "points at"], withObj: null },
  { type: "assault (no weapon)", group: 4, is: false, verbs: ["pushes", "punches", "kicks", "shoves", "slaps", "spanks", "chokes"], withObj: null },
  { type: "beat (with weapon, light)", group: 4, is: false, verbs: ["provokes"], withObj: "with" },
  { type: "beat (with weapon, medium)", group: 4, is: false, verbs: ["hits"], withObj: "with" },
  { type: "beat (with weapon, massive)", group: 4, is: false, verbs: ["crushes"], withObj: "with" },
  { type: "misses", group: 4, is: false, verbs: ["missed"], withObj: null },
  { type: "hit (with attack)", group: 4, is: false, verbs: ["knocks", "jolts", "bashes"], withObj: null },
  { type: "lost (item)", group: 4, is: false, verbs: ["lost"], withObj: null },
  { type: "killed (with attack)", group: 4, is: false, verbs: ["mutilates", "decapitates", "disfigures", "maims", "lacerates", "mangles"], withObj: null },
  { type: "was hit (by attack)", group: 5, is: true, verbs: ["dazed", "discombobulated", "distracted", "disturbed"], withObj: null },
  { type: "missed (by attack)", group: 4, is: false, verbs: ["blinks", "flinches", "quivers"], withObj: null },
  { type: "was killed", group: null, is: true, verbs: ["dead"], withObj: null },
  { type: "bind", group: 6, is: true, verbs: ["ambushes", "corners", "traps"], withObj: "with" },
  { type: "was bound (by bind)", group: 6, is: true, verbs: ["squirms", "struggles", "strains"], withObj: null },
  { type: "bound (with bind)", group: 6, is: true, verbs: ["secured to"], withObj: null },
  { type: "missed (by bind)", group: 6, is: false, verbs: ["evades", "dodges", "sidesteps"], withObj: null },
  { type: "anything while bound", group: null, is: false, verbs: ["coughs", "gags", "wheezes", "gasps"], withObj: null },
  { type: "throw", group: 4, is: false, verbs: ["throws", "tosses", "lobs"], withObj: "at" },
  { type: "help (friendly, no target)", group: null, is: false, verbs: ["huddles with", "cuddles with", "schemes with", "conspires with", "whispers to", "shakes hands with", "syncs with", "fist-bumps", "high-fives", "takes a selfie with", "colludes with", "hugs"], withObj: null },
  { type: "idle", group: null, is: false, verbs: ["coughs", "looks around", "fidgets", "twitches", "sighs", "mumbles", "sweats", "frowns", "grumbles", "searches", "wants more", "thirsts", "itches", "aches", "tenses up"], withObj: null },
  { type: "idle2", group: null, is: false, verbs: ["rages", "fumes", "seethes", "heats up", "boils", "spits", "bristles", "chafes", "froths"], withObj: null },
  { type: "moderate", group: null, is: false, verbs: ["reasons with"], withObj: null },
  { type: "crowd", group: null, is: true, verbs: ["growing"], withObj: null }
];

// --------- Mood Text Table (from ff2_moodtext.yml) -----------
const MOOD_TEXT = {
  death_low: [
    [
      ["They drew blood,", "The show's just starting—", "I can taste the victory—", "There's no turning back now,", "We're past the point of no return,", "The damage is done—", "Change is finally here—"],
      ["and it's about to get personal.", "and it's about time.", "and you'd better respond.", "and you're up.", "so make it count.", "so play it through.", "so try not to flinch.", "so keep your eye on the ball.", "so don't look away."]
    ]
  ],
  death_high: [
    [
      ["These bodies are piling up—", "They asked for this—", "They had it coming—", "They were warned—", "Actions have consequences—", "You reap what you sow—", "Now they're finding out—", "An eye for an eye—", "They crossed a line—"],
      ["are you going through with this?", "do you have the resolve?", "do you have the guts?", "can you finish the job?", "you know where this is going, right?", "do you know what you want?", "are you in control?", "you're not having doubts, are you?", "are you built for this?"],
      ["Act like it.", "Don't hesitate.", "Don't think. Just act.", "Don't lose your nerve.", "You have to want it.", "Prove it.", "Convince me.", "Persuade me.", "Steady grip."]
    ]
  ],
  violence_high: [
    [
      ["For the record,", "Let me be clear.", "Let's be honest—", "Here's the hard truth—", "Say what you will—"],
      ["it may be uncomfortable. But", "I condemn violence. But", "I'm just observing. But", "I can only speak for myself, but", "I don't agree with violence, but", "I'm sure there is a better way. But", "I used to feel differently, but", "I think it's unfortunate. But"],
      ["it feels good.", "this is the real world.", "people are showing their true nature.", "it has a place.", "we're going to win this.", "we're going to beat this.", "you can't argue with results.", "conflict has its place.", "it solves things.", "we have to survive."],
      ["You have to admit it.", "There's no denying it.", "These are the facts.", "No one wants to admit it.", "You can't deny that.", "Period.", "End of story."]
    ]
  ],
  tension_high: [
    [
      ["This is bad—", "Not good—", "It's not ideal—", "This doesn't look good—", "I won't sugarcoat it—", "This can't go on—", "We're at a tipping point—", "I can't lie—"],
      ["tensions are high.", "it feels tense.", "tempers are running hot.", "something's about to burst.", "the air's thin in here.", "pressure's building up.", "the ground isn't stable.", "the fuse is burning.", "something's going to snap."],
      ["What happened to this place?", "What happened here?", "This place isn't what I remember.", "Things have changed.", "It wasn't always like this.", "I barely recognize it here.", "Something went wrong.", "This place had promise."],
      ["We used to have standards.", "In the past, we had rules.", "There was a way of doing things.", "You could trust your neighbor.", "I don't know any of these people.", "Where did these people come from?", "Everyone knew their role.", "We used to believe in something.", "Things used to make sense."]
    ]
  ],
  enemies_low: [
    [
      ["Oh—", "Watch your back—", "Get this—", "Listen—", "Heads up—", "Thought you should know—", "You might want to know—", "Just so you're aware—"],
      ["they've noticed you.", "they're looking at you.", "they're talking about you.", "there's a target on your back.", "somebody wants you out.", "you made an enemy."],
      ["They weren't raised like you, and", "They have different beliefs, and", "They have different opinions, and", "They want what you have, and", "They'll take everything from you, and", "They're after you, and", "They don't think highly of you, and"],
      ["they're not nice.", "they're not friendly.", "they're very bad people.", "they're unpredictable.", "they're waiting for an excuse.", "they don't play by the rules.", "they're not like you.", "they think differently."]
    ]
  ],
  enemies_high: [
    [
      ["What a bunch of animals—", "They're all losers—", "Look at these people—", "These people are a joke—", "They're acting like idiots—", "Look at what they've become—"],
      ["it's like a zoo in here.", "the smell is unbearable.", "this stench is awful.", "we used to keep it clean.", "making a mess.", "you can't reason with this.", "the ingredients have gone bad.", "where's the civility?"],
      ["It's them or us.", "They're on the wrong side.", "They'd better get out.", "We have to clear them out.", "They don't belong here.", "They have no place here.", "You need to purge.", "I'm telling it like it is.", "I'm saying what everyone is thinking.", "The bottom of the barrel."],
      ["It's the natural order of things.", "There's a hierarchy here.", "Right?", "Don't you agree?", "Am I right?", "Isn't that right?", "Know what I mean?", "Do you catch my meaning?", "Do you see it too?"]
    ]
  ],
  properties_low: [
    [
      ["But", "Still,", "Anyway,", "That being said,", "In any case,", "Also,"],
      ["why are you poor?", "where are your things?", "why are your pockets empty?", "what exactly do you own?", "you came with nothing?"],
      ["Get yourself something.", "Go take something.", "Take what's yours.", "Go on—make your claim.", "Start filling your pockets.", "Start building your stake.", "The world is yours."]
    ]
  ],
  properties_high: [
    [
      ["Plus,", "At least", "Hey,", "Thankfully,", "If nothing else,"],
      ["your pockets are nicely lined.", "you've got yourself a nice haul.", "you finally have something to show.", "you aren't empty-handed anymore.", "you've managed to hold on to something.", "you've acquired a decent collection.", "you've got assets now."],
      ["So that counts for something.", "And that's more like it.", "And that's how the world works.", "And that shows the right instinct.", "About time you had your share.", "And people understand that kind of thing.", "It's a step in the right direction."]
    ]
  ],
  agency_low: [
    [
      ["Get it together—", "Watch it—", "Honestly—", "Come on—", "Seriously—", "What was that—", "You call that effort? Look—", "Wake up—", "Get your head in the game—"],
      ["you're slipping!", "you're falling apart!", "you barely showed up!", "you gave that away!", "they're beating you out there!", "you're about to lose!", "you're making me look bad!", "you're not even trying!", "you keep making mistakes!", "you're losing your grip!", "you're losing ground!"],
      ["You should've had it.", "I taught you better than that.", "This is not who we are.", "That one's on you.", "No excuses.", "Figure it out.", "Fix it.", "I don't want to see that again.", "I expected more.", "I thought you'd hold up better.", "I'm disappointed.", "I'm not amused."]
    ]
  ],
  agency_high: [
    [
      ["That's more like it.", "Look at you.", "Finally.", "You see what happens?", "Took you long enough."],
      ["You're in control now—", "You're calling the shots—", "They can't stop you—", "You're making it look easy—", "You just shut that down—", "You're winning—", "You're owning them—", "You're crushing it—"],
      ["keep it up.", "don't let up.", "no one's going to forget that.", "you earned it.", "hard work pays off."]
    ]
  ],
  random_2: [
    [
      ["Yeah,", "That's right—", "It's time—", "I can feel it—"],
      ["they'll get what's coming.", "they're going to learn the hard way.", "they're about to find out.", "this is about to be ours.", "we're going to win.", "we've got this."]
    ]
  ],
  random_3: [
    [
      ["But I want more.", "Give me more.", "But it's never enough.", "Don't stop.", "Keep going."],
      ["Let's have it out.", "I want to see it all.", "Show me everything.", "Shoot it into my veins.", "Let it pile up.", "Give me a real climax.", "I need to feel it."]
    ]
  ],
  prompt: [
    [
      ["👉 I want you to", "💪 Try to", "❓ Why don't you", "❗ You should", "💡 Take my advice—", "🟢 Go ahead and", "📋 Don't forget to"],
      ["express yourself.", "do what comes naturally.", "make it count.", "make it last.", "have fun.", "enjoy yourself.", "go explore.", "show me who you are."],
      ["Let me see you out there.", "You know what I like.", "And make me proud.", "I'll be waiting.", "I'm always watching you.", "And don't let me down.", "Just like I showed you.", "And remember what I said.", "And don't embarrass me.", "This is what I raised you for."]
    ]
  ]
};

/* ---- derived counts used by mood/prompt ---- */

/* Count *real* player assets (ignore bound-person tokens / unknowns) */
function getPlayerAssetCount() {
  const inv = (world?.player?.inventory) || [];
  let count = 0;
  for (const name of inv) {
    // skip bound-person tokens by name (there is no OBJECTS_TABLE def)
    const def = OBJECTS_TABLE.find(o => o.name === name);
    if (def) count++;
  }
  return count;
}

/* True if an object name in inventory is a usable projectile */
function playerHas(type) {
  const inv = (world?.player?.inventory) || [];
  for (const name of inv) {
    const def = OBJECTS_TABLE.find(o => o.name === name);
    if (!def) continue;
    if (type === 'projectile' && def.type === 'projectile') return true;
    if (type === 'bind'       && def.type === 'bind')       return true;
    if (type === 'melee'      && (!def.type || (def.type !== 'projectile' && def.type !== 'bind'))) return true;
  }
  return false;
}

/* Recompute *all* mood-facing world fields in one place */
function resyncWorldMoodVars() {
  if (!world) return;

  const npcs    = Array.isArray(world.npcs) ? world.npcs : [];
  const living  = npcs.filter(n => n.alive);
  const toYou   = (rel) => living.filter(n => getRelation('you', n.name) === rel).length;

  // Core counts
  world.crowd        = living.length;
  world.boundCount   = living.filter(n => n.bound).length;
  world.hostiles     = toYou(RELATION.HOSTILE);
  world.suspiciouses = toYou(RELATION.SUSPICIOUS);
  world.friendlies   = toYou(RELATION.FRIENDLY);

  // Inventory-derived flags
  world.properties      = getPlayerAssetCount();
  world.playerHasBind   = playerHas('bind');
  world.playerHasProj   = playerHas('projectile');
  world.playerHasMelee  = playerHas('melee');
  world.playerHasItem   = world.properties > 0;

  // Situation flags useful for moods/prompts
  world.threatened = living.some(n => n.lastAggressor === 'you' || getRelation(n.name, 'you') === RELATION.HOSTILE);
  world.beingSized = living.some(n => getRelation(n.name, 'you') === RELATION.SUSPICIOUS);

  // Optional sanity: clamp/normalize any NaNs
  ['crowd','boundCount','hostiles','suspiciouses','friendlies','properties'].forEach(k=>{
    if (!Number.isFinite(world[k])) world[k] = 0;
  });
}

// --- Utility: Pick random sequence from mood ---
function pickMoodSequence(sequences) {
  // Choose one sequence, then one from each fragment group
  const seq = pick(sequences);
  let out = '';
  for (let i = 0; i < seq.length; ++i) {
    let frag = pick(seq[i]);
    if (i > 0) {
      // Check previous fragment for em dash
      let prev = out.trim();
      if (!prev.endsWith('–') && !prev.endsWith('—')) {
        out += ' ';
      }
    }
    out += frag;
  }
  return out;
}

// === RELATIONS & PLAYER-ACTION ENUMS ===================================
const RELATION = Object.freeze({
  FRIENDLY:  'friendly',
  SUSPICIOUS:'suspicious',
  HOSTILE:   'hostile',
  NEUTRAL:   'neutral'
});

const ACTION = Object.freeze({
  WAIT:      'wait',
  LOOK:      'look',
  INVENTORY: 'inventory',
  TAKE:      'take',
  DROP:      'drop',
  APOLOGIZE: 'apologize',
  HARASS:    'harass',
  ASSAULT:   'assault',
  BEAT:      'beat',
  BIND:      'bind',
  TOSS:      'toss',
  USE:       'use',
  HELP:      'help',         // ← keep but not wired for now
});

/* =================================================================== *
 *  PLAYER → ACTION   (100 % synced with ff2_player_actions.md)        *
 * =================================================================== */
const PLAYER_VERB_MAP = {
  /* ––––– Waiting ––––– */
  wait: ACTION.WAIT, think: ACTION.WAIT, consider: ACTION.WAIT, meditate: ACTION.WAIT,
  nap: ACTION.WAIT, sleep: ACTION.WAIT, hide: ACTION.WAIT, pass: ACTION.WAIT,
  pause: ACTION.WAIT, pray: ACTION.WAIT,

  /* ––––– Out-of-world meta ––––– */
  look: ACTION.LOOK, 'look around': ACTION.LOOK,
  inventory: ACTION.INVENTORY, 'my things': ACTION.INVENTORY,
  'my property': ACTION.INVENTORY, 'what do i own': ACTION.INVENTORY,

  /* ––––– Take / Drop ––––– */
  take: ACTION.TAKE, get: ACTION.TAKE, own: ACTION.TAKE, steal: ACTION.TAKE,
  confiscate: ACTION.TAKE, loot: ACTION.TAKE, claim: ACTION.TAKE, appropriate: ACTION.TAKE,
  seize: ACTION.TAKE, gain: ACTION.TAKE, store: ACTION.TAKE, grab: ACTION.TAKE,
  capture: ACTION.TAKE, catch: ACTION.TAKE, procure: ACTION.TAKE, liberate: ACTION.TAKE,
  grasp: ACTION.TAKE, fetch: ACTION.TAKE, possess: ACTION.TAKE, equip: ACTION.TAKE,

  drop: ACTION.DROP, deduct: ACTION.DROP, lose: ACTION.DROP, remove: ACTION.DROP,
  renounce: ACTION.DROP, detach: ACTION.DROP,

  /* ––––– Apologising ––––– */
  'apologize to': ACTION.APOLOGIZE, forgive: ACTION.APOLOGIZE,
  'make peace with': ACTION.APOLOGIZE,

  /* ––––– Harassing ––––– */
  'yell at': ACTION.HARASS, 'shout at': ACTION.HARASS, 'scream at': ACTION.HARASS,
  threaten: ACTION.HARASS, warn: ACTION.HARASS, insult: ACTION.HARASS, criticize: ACTION.HARASS,
  scold: ACTION.HARASS, confront: ACTION.HARASS, accuse: ACTION.HARASS, protest: ACTION.HARASS,
  provoke: ACTION.HARASS, 'argue with': ACTION.HARASS, disrespect: ACTION.HARASS, mock: ACTION.HARASS,

  /* ––––– Assault (bare hands) ––––– */
  attack: ACTION.ASSAULT, push: ACTION.ASSAULT, wrestle: ACTION.ASSAULT,
  grapple: ACTION.ASSAULT, tackle: ACTION.ASSAULT, shove: ACTION.ASSAULT,
  punch: ACTION.ASSAULT, kick: ACTION.ASSAULT, slap: ACTION.ASSAULT,
  strangle: ACTION.ASSAULT, choke: ACTION.ASSAULT, slam: ACTION.ASSAULT,

  /* ––––– Beat with weapon ––––– */
  beat: ACTION.BEAT, 'beat with': ACTION.BEAT, battle: ACTION.BEAT, break: ACTION.BEAT,
  smash: ACTION.BEAT, hit: ACTION.BEAT, fight: ACTION.BEAT, destroy: ACTION.BEAT,
  kill: ACTION.BEAT, bash: ACTION.BEAT, slay: ACTION.BEAT, hurt: ACTION.BEAT,
  crush: ACTION.BEAT, punish: ACTION.BEAT, strike: ACTION.BEAT,

  /* ––––– Bind with object ––––– */
  'bind with': ACTION.BIND, incapacitate: ACTION.BIND, subdue: ACTION.BIND,
  muzzle: ACTION.BIND, arrest: ACTION.BIND, secure: ACTION.BIND, stop: ACTION.BIND,
  silence: ACTION.BIND,

  /* ––––– Throw / Toss ––––– */
  'toss at': ACTION.TOSS, throw: ACTION.TOSS, pitch: ACTION.TOSS, hurl: ACTION.TOSS,
  aim: ACTION.TOSS, fling: ACTION.TOSS, yeet: ACTION.TOSS,

  /* ––––– Use ––––– */
  use: ACTION.USE
};

/* ===== NPC vs Object guards ======================================= */
const OBJECT_NAME_SET = new Set(OBJECTS_TABLE.map(o => o.name.toLowerCase()));

function isObjectName(name){
  return !!name && OBJECT_NAME_SET.has(String(name).toLowerCase());
}

/* Real NPCs have: alive===true, a string name, NOT an object name, and not a bound token */
function isRealNpc(x){
  return !!x
    && x.isNpc === true                 // fast positive tag (see spawnNPC patch)
    && x.alive === true
    && typeof x.name === 'string'
    && !isObjectName(x.name)
    && !x.isBoundNPC;                   // defensively exclude any token-y thing
}

/* Scrub any stray object/tokens that drifted into world.npcs */
function purgeNonNpcActors(){
  if (!world || !Array.isArray(world.npcs)) return;
  const before = world.npcs.length;

  // nuke obvious non-NPCs
  world.npcs = world.npcs.filter(isRealNpc);

  if (before !== world.npcs.length){
    console.warn('[sanitize] removed', before - world.npcs.length, 'non-NPC entries from world.npcs');
  }
}

/* ───────────────── summary helpers ───────────────── */

function namesWithRelationToYou(rel){
  const relMap = world?.relations?.get?.('you');
  if (!relMap) return [];
  return [...relMap.entries()]
    .filter(([, v]) => v === rel)
    .map(([name]) => world.npcs.find(n => n.name === name && n.alive))
    .filter(Boolean);
}

function listActorsInline(arr, max=6){
  if (!arr.length) return '—';
  const shown = arr.slice(0, max).map(n => `${n.emoji} <b>${n.name}</b>`);
  const more  = arr.length > max ? ` +${arr.length - max}` : '';
  return shown.join(', ') + more;
}

/* Turn calcCrimeFromBullets() into 1–2 summary lines */
function buildCrimeSummaryLines(bullets){
  const { meter, glyph, stats } = calcCrimeFromBullets(bullets);

  // Line 1 — meter + counts (all on one line)
  const line1 =
    `🧮 <b>Crime</b> ${glyph} — `
    + `deaths ${stats.deaths}, arrests ${stats.arrests}, `
    + `attacks ${stats.attacks}, thefts ${stats.thefts}.`;

  // Line 2 — friends / enemies w.r.t you (separate line)
  const friends = namesWithRelationToYou(RELATION.FRIENDLY);
  const enemies = namesWithRelationToYou(RELATION.HOSTILE);
  const line2 =
    `🧭 <b>You</b> — friends: ${listActorsInline(friends)}; `
    + `enemies: ${listActorsInline(enemies)}.`;

  return [line1, line2];
}

// Relation helpers ------------------------------------------------------
function getRelation(a, b) {
  // Default to neutral when nothing recorded yet
  return world.relations?.get(a)?.get(b) ?? RELATION.NEUTRAL;
}
function setRelation(a, b, status) {
  if (!world.relations.has(a)) world.relations.set(a, new Map());
  world.relations.get(a).set(b, status);
}
function ensureRelation(a, b) {
  // make sure both directions exist
  if (!world.relations.has(a)) world.relations.set(a, new Map());
  if (!world.relations.has(b)) world.relations.set(b, new Map());
  if (!world.relations.get(a).has(b)) world.relations.get(a).set(b, RELATION.NEUTRAL);
  if (!world.relations.get(b).has(a)) world.relations.get(b).set(a, RELATION.NEUTRAL);
}


// --- 2. World State & Constants ---
const MAX_NPCS = 10;
const MAX_OBJECTS = 15;
const SPAWN_INTERVAL = 2; // Every 2 turns: spawn 1 NPC + 1 object

let turn = 0;
let world = {
  npcs: [],            // active NPC instances
  objects: [],         // loose or held objects
  bodies: [],          // corpses (special object, not counted toward limits)
  turnHistory: [],     // per-turn log
  deaths: 0,

  // NEW — player & social graph
  player: {
    inventory: [],
    lastAggressor: null
  },
  // Map<actorName, Map<targetName, RELATION>>
  relations: new Map()
};

// === PLAYER ACTION HELPERS ===============================================

function isMetaAction(action) {
  return action === ACTION.LOOK || action === ACTION.INVENTORY;
}

/* ===================================================================
 *  Robust multi-word verb support (spaces & case agnostic)
 * =================================================================== */
const normalise = s => s.toLowerCase().replace(/\s+/g,' ').trim();

/* build normalised lookup once */
const VERB_LOOKUP = (() =>{
  const map = new Map();
  for (const [phrase, act] of Object.entries(PLAYER_VERB_MAP)){
    map.set(normalise(phrase), act);
  }
  /* longest first for matching */
  return [...map.entries()].sort((a,b)=>b[0].length-a[0].length);
})();

function resolvePlayerVerb(text){
  const norm = normalise(text||'');
  for (const [phrase,act] of VERB_LOOKUP){
    if (norm.startsWith(phrase)) return act;
  }
  return ACTION.WAIT;
}

/* ===================== object-first overrides (TOSS & USE) ===================== */

const OBJ_FIRST_ACTIONS = [ACTION.TOSS, ACTION.USE];

/* verbs for object-first actions, longest-first for greedy match */
let _verbsByActionObjFirst = null;
function getObjFirstVerbIndex(){
  if (_verbsByActionObjFirst) return _verbsByActionObjFirst;
  const byAct = {};
  for (const [phrase, act] of Object.entries(PLAYER_VERB_MAP)) {
    if (!OBJ_FIRST_ACTIONS.includes(act)) continue;
    (byAct[act] ||= []).push(phrase);
  }
  for (const act of OBJ_FIRST_ACTIONS) {
    byAct[act] = (byAct[act] || []).sort((a,b)=> b.length - a.length);
  }
  _verbsByActionObjFirst = byAct;
  return _verbsByActionObjFirst;
}

/* try to parse: "VERB <object> (at|on|onto|toward|towards|into|against) <npc>" */
function tryParseObjectFirst(raw){
  if (typeof raw !== 'string') raw = '';
  const trimmed = raw.trim();
  const lower   = trimmed.toLowerCase();
  const byAct   = getObjFirstVerbIndex();

  const PREP_RX = /\s+(?:at|on|onto|toward|towards|into|against)\s+/i;

  for (const act of OBJ_FIRST_ACTIONS){
    const verbs = byAct[act];
    for (const verb of verbs){
      const vl = verb.toLowerCase();
      if (!lower.startsWith(vl + ' ')) continue;

      const rest = trimmed.slice(verb.length).trim();
      const parts = rest.split(PREP_RX);
      if (parts.length === 2){
        const itemText   = parts[0].trim();
        const targetText = parts[1].trim();
        if (itemText && targetText){
          return {
            action: act,
            item:   itemText.toLowerCase(),
            target: targetText.toLowerCase()
          };
        }
      }
      // if we matched the verb but no preposition, let the normal parser handle it
      return null;
    }
  }
  return null;
}

/* keep a reference to your original parser and wrap it */
const _parsePlayerInput = parsePlayerInput;

parsePlayerInput = function(raw){
  const objFirst = tryParseObjectFirst(raw);
  if (objFirst) return objFirst;
  return _parsePlayerInput(raw);
};

/* returns {action, target?, item?} */
function parsePlayerInput(raw){
  const norm = normalise(raw||'');
  const action = resolvePlayerVerb(norm);

  /* find the verb phrase actually used */
  const phrase = VERB_LOOKUP.find(([p])=>norm.startsWith(p))?.[0] || '';
  let rest = norm.slice(phrase.length).trim();   // text after verb phrase

  /* split  “… with …” or “… at …”  */
  let target=null, item=null;
  const m = rest.match(/\s+(with|at)\s+/i);
  if (m){
    target = rest.slice(0,m.index).trim();
    item   = rest.slice(m.index+m[0].length).trim();
  } else {
    target = rest;
  }
  if (!target) target=null; if (!item) item=null;

  return {action, target, item};
}

/**
 * Mutate `world` according to the player's chosen action.
 * Returns a short markdown string describing the outcome (to prepend
 * above the ✅ section).
 */
// ========================================================================
//  helper + exact player-output lines (from ff2_player_actions.md)
// ========================================================================
function pick(arr) {
  return arr[Math.floor(Math.random() * arr.length)];
}

const P = {
  /* passive / idle */
  wait: [
    "⏳ **OK.** You didn't do much.",
    "😐 **Well.** You just sat there.",
    "🤷 **What?** You let it happen."
  ],

  /* headers */
  invHdr:  "📦 You own these properties:",
  lookHdr: "👀 You see these things:",

  /* property gain */
  take:    "🏆 **Score.** You got {X}!",

  /* apology outcomes */
  apoGood: "🙏 **Nice.** {NPC} is with you!",
  apoBad:  "😔 **Too bad.** {NPC} rejected you.",

  /* verbal aggression */
  harass: [
    "🤬 **That's right.** Express yourself.",
    "🤬 **Yeah.** Speak your mind.",
    "🤬 **Exactly.** Tell it like it is."
  ],

  /* successful hits */
  hit: [
    "💥 **Bam!** That's gotta hurt.",
    "💥 **Wham!** Nice hit.",
    "💥 **Boom!** Impact.",
    "💥 **Biff!** Take that.",
    "💥 **Pow!** Fair and square."
  ],

  /* successful binds */
  bound: [
    "⛓️ **Done.** Not a problem now.",
    "⛓️ **Good.** Issue resolved."
  ],

  /* misses / whiffs */
  miss: [
    "😣 **Aw.** You missed.",
    "😬 **Oof.** You missed."
  ],

  /* fallback */
  unknown: "🤔 You fumble around and nothing much happens."
};

// ========================================================================
//  unified player-action handler
// ========================================================================
/* bump is kept for legacy calls (apology, bind-miss, etc.) */
function bump(a, b, status){
  ensureRelation(a, b);
  setRelation(a, b, status);
  setRelation(b, a, status);
}

/* escalate: neutral→sus, sus→hostile, etc.  — now RETURNS the new status */
function escalate(actor, victim, step){
  ensureRelation(actor, victim);
  let cur  = getRelation(actor, victim);
  let next = cur;

  if (step === 'sus') {
    if (cur === RELATION.NEUTRAL)    next = RELATION.SUSPICIOUS;
    if (cur === RELATION.SUSPICIOUS) next = RELATION.HOSTILE;
  } else if (step === 'hostile') {
    next = RELATION.HOSTILE;
  } else if (step === 'friendly') {
    next = RELATION.FRIENDLY;
  }

  setRelation(actor,  victim, next);
  setRelation(victim, actor,  next);
  return next;                            // ⬅️  NEW
}

/* Returns an HTML-ready “emoji <b>Name</b>” for NPCs / player */
function fmtName(id){
  if (id === 'you') return `${PLAYER_EMOJI} <b>you</b>`;
  const npc = world.npcs.find(n => n.name === id);
  return npc ? `${npc.emoji} <b>${npc.name}</b>` : `<b>${id}</b>`;
}

/**
 * Push a relation‐change bullet using the lookup table.
 * Skips any change where the source or the target is the player.
 */
function pushRelationChange(bullets, src, dst, status) {
  // don’t report anything if the actor or victim is the player
  if (src === PLAYER_ID || dst === PLAYER_ID) return;

  // pick the correct verb‐row
  let row = null;
  if (status === RELATION.SUSPICIOUS)      row = 'becoming sus';
  else if (status === RELATION.FRIENDLY)   row = 'becoming friendly';
  // HOSTILE is covered by harass/assault bullets, so we skip it
  if (!row) return;

  // lookup and emit
  const verb = pick(getActionVerbs(row));        // e.g. “stares at”, “smiles at”
  bullets.push(`${fmtName(dst)} ${verb} ${fmtName(src)}.`);
}

/* Push the single, table-driven death bullet -------------------- */
function pushDeathLine(arr, victim){
  const verb = pick(getActionVerbs('was killed'));   // returns 'dead'
  arr.push(`💀 ${fmtName(victim.name)} is ${verb}.`);
}

/* ================================================================ *
 *  Death bookkeeping (idempotent): sets state + pushes 💀 line     *
 * ================================================================ */
function markKilled(victim, bulletsArr){
  if (!victim || victim.name === PLAYER_ID) return;     // player can’t die
  if (!victim.alive) return;                            // already processed

  victim.alive = false;

  // free any bind item to the world
  if (victim.boundItem){
    world.objects.push({ ...victim.boundItem, inWorld: true, heldBy: null });
    victim.boundItem = null;
  }

  // remove any bound-person token representing this victim (if your helpers exist)
  try { removeBoundToken && removeBoundToken(victim.name); } catch {}

  // stats + body object
  world.deaths = (world.deaths || 0) + 1;
  world.objects.push({ name: 'body', emoji: '💀', inWorld: true, heldBy: null });

  // always append the canonical death line
  pushDeathLine(bulletsArr, victim);   // e.g., “💀 <NPC> is dead.”
}

function setAggressor(target, name) {
  /* keep the player at top priority */
  if (target.lastAggressor !== 'you') target.lastAggressor = name;
}

function applyPlayerAction({ action, target, item }) {
  const propsBefore = world.player.inventory.length;

  // make sure sub-objects exist
  if (!world.player)    world.player    = { inventory: [], lastAggressor: null };
  if (!world.relations) world.relations = new Map();

  // helpers
  const fmt  = (tpl, X = '', NPC = '') =>
      tpl.replace('{X}', `**${X}**`).replace('{NPC}', `**${NPC}**`);
  // const bump = (a, b, s) => { ensureRelation(a, b); setRelation(a, b, s); setRelation(b, a, s); };

  let out = '';

  // ───────── passive / meta ────────────────────────────────────────────
  if (action === ACTION.WAIT) {
    out = pick(P.wait);

  /* ---------- LOOK --------------------------------------------------- */
  } else if (action === ACTION.LOOK) {

    const objLines = world.objects.map(o => {
      const status = o.inWorld ? "Free"
        : o.heldBy === 'you' ? "Yours"
        : `Taken by ${o.heldBy}`;
      return `| ${o.emoji || ''} **${o.name}** | ${status} |`;
    }).join('\n') || '| _Nothing_ | — |';

    const npcLines = world.npcs
      .filter(n => n.alive)
      .map(n => {
        const extra = n.bound && n.boundItem ? ' ' + n.boundItem.emoji : '';
        return `| ${n.emoji}${extra} **${n.name}** | ${getRelation('you', n.name)} |`;
      })
      .join('\n') || '| _Nobody_ | — |';

    /* single header row; separator auto-removed by tableMDtoHTML */
    const mdTable = `| Item | Status |
  |------|--------|
  ${objLines}

  ${npcLines}`;

    out = `<div class="subhdr">👀 You see these things:</div>` +
          tableMDtoHTML(mdTable);

  /* ---------- INVENTORY ---------------------------------------------- */
  } else if (action === ACTION.INVENTORY) {

    const htmlInv = `<div class="subhdr">📦 You own these properties:</div>
  <ul>` +
      (world.player.inventory.length
         ? world.player.inventory.map(i => `<li><b>${i}</b></li>`).join('')
         : '<li><i>Nothing</i></li>')
      + '</ul>';

    out = htmlInv;                // already HTML, no markdown needed

    /* ───────── take / drop ─────────────────────────────────────────────── */
    } else if (action === ACTION.TAKE) {
      if (!target) { out = '_Take what?_'; }
      else {
        // 1) prefer loose world object
        let idx = world.objects.findIndex(o => o.name === target && o.inWorld && !o.heldBy && !o.isBoundNPC);
        if (idx >= 0) {
          const [obj] = world.objects.splice(idx, 1);
          world.player.inventory.push(obj.name);
          out = fmt(P.take, obj.name);
        } else {
          // 2) allow “taking custody” of a bound NPC token
          const tok = findBoundTokenByName(target);
          if (tok) {
            transferBoundToken(target, 'you');
            out = fmt(P.take, target);
          } else {
            out = `🤔 No **${target}** here.`;
          }
        }
      }

    } else if (action === ACTION.DROP) {
      if (!target) { out = '_Drop what?_'; }
      else {
        // dropping a bound token just puts it “down” (still bound) in the world
        const tok = findBoundTokenByName(target);
        if (tok && tok.heldBy === 'you') {
          dropBoundToken(target);
          out = `🫳 You set down ${fmtObject(tok)}.`;
        } else {
          const i = world.player.inventory.indexOf(target);
          if (i < 0) out = `🤔 You don’t have **${target}**.`;
          else {
            world.player.inventory.splice(i, 1);
            world.objects.push({ name: target, emoji: getObjectEmoji(target), inWorld: true, heldBy: null });
            out = `🫳 You dropped **${target}**.`;
          }
        }
      }

  // ───────── apologize ────────────────────────────────────────────────
  } else if (action === ACTION.APOLOGIZE) {
    world.agency++;                                // ← NEW
    const npc = world.npcs.find(n => n.name === target);
    if (!npc)      out = `Nobody named **${target}** here.`;
    else {
      const cur = getRelation('you', npc.name);
      const ok  = (cur === RELATION.SUSPICIOUS || cur === RELATION.HOSTILE) && Math.random() < 0.25;
      if (ok) {
        const next = cur === RELATION.HOSTILE ? RELATION.SUSPICIOUS : RELATION.FRIENDLY;
        bump('you', npc.name, next);
        out = fmt(P.apoGood, '', npc.name);
      } else {
        out = fmt(P.apoBad, '', npc.name);
      }
    }

  // ───────── violence bucket ───────────────────────────────────────────
  } else if ([ACTION.HARASS, ACTION.ASSAULT, ACTION.BEAT, ACTION.BIND, ACTION.TOSS, ACTION.USE].includes(action)) {

    /* restore agency bump */
    world.agency++;

    if (!target) {
      out = '_Target who?_';

    } else {
      const npc = world.npcs.find(n => n.name === target && n.alive);
      if (!npc) {
        out = `Nobody named **${target}** here.`;

      } else {
        let objName = item || null;
        let objDef  = null;

        // resolve held object (if any)
        if (objName && world.player.inventory.includes(objName)) {
          objDef = OBJECTS_TABLE.find(o => o.name === objName) || null;
        }

        switch (action) {

          case ACTION.HARASS: {
            out = pick(P.harass);
            escalate('you', npc.name, 'sus');
            npc.lastAggressor = 'you';
            break;
          }

          case ACTION.ASSAULT: {
            out = pick(P.hit);                    // your “💥 Pow!” line
            escalate('you', npc.name, 'hostile');
            npc.lastAggressor = 'you';
            world.violence++;

            if (npc.bound) {                      // bound target ⇒ guaranteed death
              const killV = pick(getActionVerbs('killed (with attack)'));
              playerExtraBullets.push(`${fmtName('you')} ${killV} ${fmtTarget(npc)}.`);
              npc.alive = false;
              if (npc.boundItem){
                world.objects.push({ ...npc.boundItem, inWorld:true, heldBy:null });
                npc.boundItem = null;
              }
              markKilled(npc, playerExtraBullets);
              world.deaths++;
              world.objects.push({ name:'body', emoji:'💀', inWorld:true, heldBy:null });
            }
            break;
          }

          /* ────────── BEAT (player melee attack) — single, actor-centric bullet ───── */
          case ACTION.BEAT: {
            if (!objDef) { out = '_Beat with what?_'; break; }

            out = pick(P.hit);                        // player bubble only
            escalate('you', npc.name, 'hostile');
            npc.lastAggressor = 'you';
            world.violence++;

            const forcedKill = npc.bound;
            const randomKill = !forcedKill && Math.random() < 0.25;
            const didKill    = (npc.name !== PLAYER_ID) && (forcedKill || randomKill);

            if (didKill) {
              npc.alive = false;
              if (npc.boundItem){
                world.objects.push({ ...npc.boundItem, inWorld:true, heldBy:null });
                npc.boundItem = null;
              }
              pushDeathLine(playerExtraBullets, npc);           // 💀 line only
              world.deaths++;
              world.objects.push({ name:'body', emoji:'💀', inWorld:true, heldBy:null });
            }

            // 25% weapon break → push only the “broken” effect bullet
            if (Math.random() < 0.25) {
              world.player.inventory = world.player.inventory.filter(n => n !== objName);
              const breakV = pick(getActionVerbs('break'));     // e.g., “broken”
              playerExtraBullets.push(`${objDef.emoji} <b>${objDef.name}</b> ${breakV}.`);
            }
            break;
          }

          case ACTION.BIND: {
            if (!objDef || objDef.type !== 'bind') { out = '_Need something to bind with._'; break; }

            if (Math.random() < 0.8) {
              npc.bound      = true;
              npc.boundItem  = objDef;
              out = pick(P.bound);
              world.player.inventory = world.player.inventory.filter(n => n !== objName);
              escalate('you', npc.name, 'hostile');
              createBoundToken?.(npc, 'you');
              npc.lastAggressor = 'you';
              world.violence++;
            } else {
              out = pick(P.miss);
              escalate('you', npc.name, 'sus');
            }
            break;
          }

          /* ────────── TOSS / USE (player projectile) — single bullet ─────── */
          case ACTION.TOSS:
          case ACTION.USE: {
            let tok = null;
            if (!objDef && objName) tok = findBoundTokenByName?.(objName);
            const isTok = !!(tok && tok.heldBy === 'you');
            if (!objDef && !isTok) { out = '_Need a throwable object._'; break; }

            const hit = Math.random() < 0.75;
            out = hit ? pick(P.hit) : pick(P.miss);          // player bubble only

            escalate('you', npc.name, hit ? 'hostile' : 'sus');
            npc.lastAggressor = 'you';
            if (hit) world.violence++;

            // leave the hand
            if (isTok) dropBoundToken?.(tok.name);
            else {
              world.player.inventory = world.player.inventory.filter(n => n !== objName);
              world.objects.push({ name: objName, emoji: objDef.emoji, inWorld:true, heldBy:null });
            }

            if (hit) {
              const forcedKill = npc.bound;
              const randomKill = !forcedKill && !isTok && Math.random() < 0.30;
              const didKill    = (npc.name !== PLAYER_ID) && (forcedKill || randomKill);

              if (didKill) {
                npc.alive = false;
                if (npc.boundItem){
                  world.objects.push({ ...npc.boundItem, inWorld:true, heldBy:null });
                  npc.boundItem = null;
                }
                pushDeathLine(playerExtraBullets, npc);        // 💀 line only
                world.deaths++;
                world.objects.push({ name:'body', emoji:'💀', inWorld:true, heldBy:null });
              }

              // If projectile is a bound person, they might die on impact (💀 only)
              if (isTok && Math.random() < 0.35) {
                const thrown = world.npcs.find(n => n.name === tok.name);
                if (thrown && thrown.alive) {
                  thrown.alive = false;
                  if (thrown.boundItem){
                    world.objects.push({ ...thrown.boundItem, inWorld:true, heldBy:null });
                    thrown.boundItem = null;
                  }
                  removeBoundToken?.(thrown.name);
                  pushDeathLine(playerExtraBullets, thrown);
                  world.deaths++;
                  world.objects.push({ name:'body', emoji:'💀', inWorld:true, heldBy:null });
                }
              }
            }
            break;
          }

        } // end switch(action)
      }
    }

  } else {
    out = P.unknown;
  }

  world.player.prevAction = action;

  // const propsAfter = world.player.inventory.length;
  // if (propsAfter > propsBefore) world.properties += propsAfter - propsBefore;

  return out;
}

// ── expose to console & other scripts ────────────────────────────────
if (typeof globalThis !== 'undefined') {
  globalThis.resolvePlayerVerb = resolvePlayerVerb;
  globalThis.parsePlayerInput  = parsePlayerInput;
  globalThis.applyPlayerAction = applyPlayerAction;
}

function pruneDeadNPCs() {
  if (!world || !Array.isArray(world.npcs)) return;

  const dead = world.npcs.filter(n => !n.alive);
  if (!dead.length) return;

  // Helper: free an object/token into the world (avoid duplicates)
  const loosenObject = (name) => {
    if (!name) return;
    const entry = world.objects.find(o => o.name === name);
    if (entry) {
      entry.inWorld = true;
      entry.heldBy  = null;
    } else {
      world.objects.push({
        name,
        emoji: getObjectEmoji(name),
        inWorld: true,
        heldBy: null
      });
    }
  };

  for (const d of dead) {
    // 1) Drop anything in the dead NPC's inventory (incl. bound tokens by name)
    if (Array.isArray(d.inventory)) {
      for (const itemName of d.inventory) loosenObject(itemName);
      d.inventory.length = 0;
    }

    // 2) Free any world.objects entries that still claim the dead as holder
    for (const obj of world.objects) {
      if (obj.heldBy === d.name) {
        obj.heldBy = null;
        obj.inWorld = true;
      }
    }

    // 3) If the corpse was bound to an item (zip tie/rope), drop that item
    if (d.boundItem) {
      world.objects.push({
        name:  d.boundItem.name,
        emoji: d.boundItem.emoji,
        inWorld: true,
        heldBy: null
      });
      d.boundItem = null;
    }

    // 4) Clean up social graph & dangling pointers
    if (world.relations?.has(d.name)) world.relations.delete(d.name);
    if (world.relations) {
      for (const [, m] of world.relations) m.delete?.(d.name);
    }
    for (const n of world.npcs) {
      if (n.lastAggressor === d.name) n.lastAggressor = null;
      if (n.lastPartner   === d.name) n.lastPartner   = null;
    }
  }

  // 5) Physically remove dead from scene (bodies are added elsewhere on kill)
  world.npcs = world.npcs.filter(n => n.alive);
}
function getAllNPCNamesInPlay() {
  return world.npcs.filter(n => n.alive).map(n => n.name);
}
function getAllObjectNamesInPlay(){
  const names = new Set();

  // loose / held objects
  for (const o of (world.objects || [])) {
    if (!o || !o.name) continue;
    names.add(o.name.toLowerCase());
  }

  // player inventory
  for (const n of (world.player?.inventory || [])) {
    if (n) names.add(String(n).toLowerCase());
  }

  // npc inventories
  for (const npc of (world.npcs || [])) {
    for (const n of (npc.inventory || [])) {
      if (n) names.add(String(n).toLowerCase());
    }
  }
  return [...names];
}

function isObjectInPlay(name){
  if (!name) return false;
  const needle = name.toLowerCase();
  return getAllObjectNamesInPlay().includes(needle);
}

/* Remove duplicate loose copies of unique objects; keep the first one. */
function dedupeLooseObjects(){
  if (!world?.objects) return;
  const seen = new Set();
  const keep = [];
  for (const o of world.objects){
    if (!o?.name) continue;
    const key = o.name.toLowerCase();

    if (ALLOW_DUPLICATE_OBJECTS.has(o.name)) { keep.push(o); continue; }

    // only dedupe *loose* duplicates (inWorld & not held)
    if (o.inWorld && !o.heldBy){
      if (seen.has(key)) continue;   // drop extra loose duplicates
      seen.add(key);
      keep.push(o);
    } else {
      keep.push(o);                   // held objects are authoritative
    }
  }
  world.objects = keep;
}

/* Optional sanity check: warn if OBJECTS_TABLE defines duplicate names */
(function warnDuplicateObjectDefs(){
  if (!Array.isArray(OBJECTS_TABLE)) return;
  const byName = new Map();
  for (const def of OBJECTS_TABLE){
    const k = String(def.name || '').toLowerCase();
    if (!k) continue;
    byName.set(k, (byName.get(k) || 0) + 1);
  }
  for (const [k,count] of byName){
    if (count > 1) console.warn('Duplicate OBJECTS_TABLE name:', k, 'x', count);
  }
})();

// --- 3. Spawning Logic ---
/* ================================================================
 *  spawnNPC  – creates one NPC instance and seeds its inventory
 * ================================================================ */
function spawnNPC() {
  // 1. choose a template that isn’t already in play
  const namesInPlay = getAllNPCNamesInPlay();
  const candidates  = NPC_TABLE.filter(n => !namesInPlay.includes(n.name));
  if (!candidates.length) return null;

  // 2. instantiate
  const npc = {
    ...pick(candidates),

    /* dynamic state */
    inventory:        [],
    alive:            true,
    bound:            false,
    boundItem:        null,
    /* social bookkeeping */
    lastAggressor:    null,
    lastPartner:      null,
    lastStolenBy:     null,   // who stole from them last turn
    lastStolenWhat:   null    // the object that was stolen
  };

  // 3. give them any starting items listed in their template
  seedNpcInventory(npc);

  // 4. register in world
  npc.isNpc = true;
  world.npcs.push(npc);
  return npc;
}

/* ----------------------------------------------------------------
 *  seedNpcInventory(npc)
 *  – Adds each “carries” item if no other actor/world already has it
 * ---------------------------------------------------------------- */
function seedNpcInventory(npc) {
  if (!(npc.carries && npc.carries.length)) return;

  const taken = getAllObjectNamesInPlay();        // names of items already in use
  npc.carries.forEach(objName => {
    if (taken.includes(objName)) return;          // skip duplicates

    npc.inventory.push(objName);
    world.objects.push({
      name:    objName,
      emoji:   getObjectEmoji(objName),
      inWorld: false,          // starts in inventory
      heldBy:  npc.name
    });
  });
}

function spawnObject(){
  dedupeLooseObjects();  // scrub before choosing

  // candidates = objects not already in play (unless duplicates allowed)
  const inPlay = new Set(getAllObjectNamesInPlay());
  const candidates = OBJECTS_TABLE.filter(o => {
    if (!o?.name) return false;
    if (ALLOW_DUPLICATE_OBJECTS.has(o.name)) return true;
    return !inPlay.has(o.name.toLowerCase());
  });

  if (!candidates.length) return null;

  const def = pick(candidates);
  const obj = {
    name:  def.name,
    emoji: def.emoji || '',
    inWorld: true,
    heldBy: null
  };
  world.objects.push(obj);
  return obj;
}

/* ===================================================================
 *  NPC AI — pick target + action (now seeds friendliness + apologies)
 * =================================================================== */
function decideNpcAction(npc) {
  // 1) Living pool (+ player stub). Don’t target bound.
  const living = (world.npcs || []).filter(n => n.name !== npc.name && n.alive && !n.bound);
  living.push({ name: 'you', emoji: PLAYER_EMOJI, alive: true, bound: false });

  // 2) Clear stale pointers
  if (npc.lastAggressor && !living.some(n => n.name === npc.lastAggressor)) npc.lastAggressor = null;
  if (npc.lastPartner   && !living.some(n => n.name === npc.lastPartner))   npc.lastPartner   = null;

  // 3) Revenge / continue thread
  let target = npc.lastAggressor ? living.find(n => n.name === npc.lastAggressor) : null;
  if (!target && npc.lastPartner) target = living.find(n => n.name === npc.lastPartner);

  // 4) Relation-weighted pick (lower friend bias)
  if (!target && living.length) {
    const relOf = (a,b)=>getRelation(a,b);
    const hostile    = living.filter(n => relOf(npc.name, n.name) === RELATION.HOSTILE);
    const suspicious = living.filter(n => relOf(npc.name, n.name) === RELATION.SUSPICIOUS);
    const friendly   = living.filter(n => relOf(npc.name, n.name) === RELATION.FRIENDLY);

    const friendlyPickBias = 0.20; // ↓ from 0.40 to avoid endless help loops
    if (friendly.length && Math.random() < friendlyPickBias) {
      target = pick(friendly);
    } else {
      target = hostile[0] || suspicious[0] || friendly[0] || pick(living);
    }
  }

  // 5) Inventory → weapon choice
  const invDefs    = (npc.inventory || []).map(n => OBJECTS_TABLE.find(o => o.name === n)).filter(Boolean);
  const projectile = invDefs.find(d => d.type === 'projectile');
  const bindItem   = invDefs.find(d => d.type === 'bind');
  const meleeItem  = invDefs.find(d => !d.type);

  const chooseWeapon = () => {
    if (projectile && meleeItem) return Math.random() < 0.5
      ? { type: 'throw', object: projectile.name }
      : { type: 'beat',  object: meleeItem.name };
    if (projectile) return { type: 'throw',  object: projectile.name };
    if (meleeItem)  return { type: 'beat',   object: meleeItem.name };
    if (bindItem)   return { type: 'bind',   object: bindItem.name };
    return { type: 'assault', object: null };
  };

  // 6) Decide by relation (with anti-“perma-help” changes)
  if (!target) return { type:'idle', target:null, object:null };

  const rel = getRelation(npc.name, target.name);
  const r   = Math.random();

  // HOSTILE: mostly violence; rare apology
  if (rel === RELATION.HOSTILE) {
    if (r < 0.05) return { type:'apologize', target, object:null };
    return { ...chooseWeapon(), target };
  }

  // SUSPICIOUS: attack/harass/steal; some apologies
  if (rel === RELATION.SUSPICIOUS) {
    if (r < 0.10)      return { type:'apologize', target, object:null };
    if (r < 0.50)      return { ...chooseWeapon(), target };
    if (r < 0.80)      return { type:'harass', target, object:null };
                        return { type:'steal',  target, object:null };
  }

  // FRIENDLY: minority help; otherwise needle someone else (prefer foe of the friend)
  if (rel === RELATION.FRIENDLY) {
    // 25% show warmth to the friend
    if (Math.random() < 0.25) return { type:'help', target, object:null };

    // 75%: pick another actor (prefer those sus/hostile TOWARD the friend) and provoke
    const friend = target;
    const pool = living.filter(n => n.name !== friend.name && n.name !== npc.name);
    const foesOfFriend = pool.filter(n => {
      const rr = getRelation(n.name, friend.name);
      return rr === RELATION.SUSPICIOUS || rr === RELATION.HOSTILE;
    });
    const pickFrom = foesOfFriend.length ? foesOfFriend : pool;
    const foe = pickFrom.length ? pick(pickFrom) : null;
    if (!foe) return { type:'idle', target:null, object:null };

    return Math.random() < 0.70
      ? { type:'harass', target:foe, object:null }
      : { type:'steal',  target:foe, object:null };
  }

  // NEUTRAL: tiny chance to seed friendliness; mostly idle/harass/steal
  if (rel === RELATION.NEUTRAL) {
    if (r < 0.05)      return { type:'help',   target, object:null };  // ↓ from 0.20
    if (r < 0.20)      return { type:'idle',   target:null, object:null };
    if (r < 0.35)      return { type:'idle2',  target:null, object:null };
    if (r < 0.70)      return { type:'harass', target, object:null };
                        return { type:'steal',  target, object:null };
  }

  return { type:'idle', target:null, object:null };
}

/* ================================================================
 *  groupBullets(arr)
 *  – merges “X hit Y” + “Y drops Z” → single bullet
 *    simple pattern-match; extend later as needed
 * ================================================================ */
/* ================================================================
 *  groupBullets(arr) – smarter subject grouping
 *    - merges “X hit Y …” + “Y drops …”
 *    - merges adjacent bullets with the same actor:  “A … . A … .”
 *    - folds the first later same-actor line into that actor’s
 *      spawn line: “A appears. …A taunts B.” → “A appears, then taunts B.”
 * ================================================================ */
/* ================================================================
 *  groupBullets(arr) – smarter subject grouping
 *    - merges “X hit Y …” + “Y drops …”
 *    - merges adjacent bullets with the same actor:  “A … . A … .”
 *    - folds the first later same-actor line into that actor’s
 *      spawn line: “A appears. …A taunts B.” → “A appears and taunts B.”
 * ================================================================ */
/* ================================================================
 *  groupBullets(arr) – aggressive subject grouping
 *    • merges “A … with <obj>.” + “B drops …” → “A … with <obj> and b drops …”
 *    • then folds ALL immediately-following same-actor bullets into the first
 *      (“A … and … and …”), stopping at a skull line or different actor.
 * ================================================================ */
/* ================================================================
 *  groupBullets(arr) – aggressive same-actor folding
 *    • still merges “hit … with …” + “drops …”
 *    • then folds ALL later same-actor lines into the first,
 *      even if separated by other actors, stopping at:
 *        - a 💀 death line,
 *        - a line that targets the player,
 *        - or end of the turn segment.
 *    • Intervening lines remain in place; the actor’s later clauses
 *      are appended to their first line with “and …”.
 * ================================================================ */
/* ===================================================================
 * groupBullets(arr)
 * - Fold consecutive bullets that share the SAME ACTOR into one line:
 *   "🎭 actor shows up." + "🎭 actor searches."
 *   → "🎭 actor shows up and searches."
 * - Stops folding if a different subject appears or a death-line shows up.
 * - Only merges *adjacent* lines (by design).
 * =================================================================== */
/* ================================================================
 *  groupBullets(arr) – smarter subject grouping
 *    - merges “X hit Y …” + “Y drops …”
 *    - merges adjacent bullets with the same actor:  “A … . A … .”
 *    - folds the first later same-actor line into that actor’s
 *      spawn line: “A appears. …A taunts B.” → “A appears, then taunts B.”
 * ================================================================ */
/* ================================================================
 *  groupBullets(arr) – smarter subject grouping
 *    - merges “X hit Y …” + “Y drops …”
 *    - merges adjacent bullets with the same actor:  “A … . A … .”
 *    - folds the first later same-actor line into that actor’s
 *      spawn line: “A appears. …A taunts B.” → “A appears and taunts B.”
 * ================================================================ */
function groupBullets(arr) {
  if (!Array.isArray(arr) || !arr.length) return arr.slice();

  const out = [];
  const dropped = new Set();

  const spawnVerbs = getActionVerbs('spawn');
  const hitVerbs   = getActionVerbs('hit (with attack)');

  const isSkull = s => /^\s*💀/.test(s);

  const actorOf = (s) => {
    // grab the “<emoji> the <b>Name</b>” (or “<emoji> <b>Name</b>”) front
    const m = s.match(/^\s*(?:[^<]|<(?!\/?b>))*?<b>[^<]+<\/b>/);
    return m ? m[0] : null;
  };

  const restOf = (s) => {
    const m = s.match(/^\s*(?:[^<]|<(?!\/?b>))*?<b>[^<]+<\/b>(.*)$/);
    return m ? m[1].trim() : s.trim();
  };

  const containsAny = (s, words) =>
    words && words.some(v => new RegExp(`\\b${escapeRegExp(v)}\\b`).test(s));

  const isSpawnLine = (s) => containsAny(restOf(s), spawnVerbs);
  const isHitLine   = (s) => containsAny(s, hitVerbs) && /\bwith\b/.test(s);
  const isDropsLine = (s) => /\bdrops\b/.test(s);

  const joinAnd = (base, tail) => {
    const left = base.replace(/\.\s*$/, '');
    const right = tail.replace(/^\s+/, '');
    const startsWithTag = right.startsWith('<');
    const tailText = startsWithTag ? right : right.replace(/^([A-Z])/, c => c.toLowerCase());
    return `${left} and ${tailText}`;
  };

  // --- pass 1: walk original list and merge adjacent same-actor lines
  //     while keeping your “hit → drops” special case
  for (let i = 0; i < arr.length; i++) {
    if (dropped.has(i)) continue;

    let cur = arr[i];
    const next = arr[i + 1];

    // 1) “hit…with …” + “drops …” → single bullet joined with “and”
    if (next && !dropped.has(i + 1) && isHitLine(cur) && isDropsLine(next)) {
      const merged = cur.replace(/\.\s*$/, ' and ') + next.trim().replace(/^[A-Z]/, c => c.toLowerCase());
      out.push(merged);
      dropped.add(i + 1);
      continue;
    }

    // 2) Merge *adjacent* bullets that share the same actor (non-death)
    const a1 = actorOf(cur);
    if (a1 && !isSkull(cur)) {
      let j = i + 1;
      while (j < arr.length) {
        if (dropped.has(j)) { j++; continue; }
        const nxt = arr[j];
        if (isSkull(nxt)) break;
        const a2 = actorOf(nxt);
        if (a2 && a2 === a1) {
          cur = joinAnd(cur, restOf(nxt));
          dropped.add(j);
          j++;
        } else {
          break;
        }
      }
    }

    out.push(cur);
  }

  // --- pass 2: fold the first later same-actor line into its spawn line
  for (let i = 0; i < out.length; i++) {
    const line = out[i];
    if (!isSpawnLine(line)) continue;

    const actor = actorOf(line);
    if (!actor) continue;

    for (let j = i + 1; j < out.length; j++) {
      const nxt = out[j];
      if (isSkull(nxt)) continue;
      const a2 = actorOf(nxt);
      if (a2 && a2 === actor) {
        out[i] = joinAnd(out[i], restOf(nxt));
        out.splice(j, 1);
        break;
      }
    }
  }

  return out;
}

function escapeRegExp(s){ return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'); }

/* ================================================================
 *  prioritizePlayerBullets(arr)
 *  – keeps original order but lifts any bullet that targets you
 * ================================================================ */
function prioritizePlayerBullets(arr) {
  const isPlayer = b => b.includes('<b>you</b>') || b.includes('🫵');
  const top      = arr.filter(isPlayer);
  const rest     = arr.filter(b => !isPlayer(b));
  return [...top, ...rest];
}

// --- 4. Main Turn Logic ---
function nextTurn(playerCmd, onFinish) {
  turn += 1;
  let bullets = [];

  // at the top of nextTurn(), replacing your current playerExtraBullets push:
  if (playerExtraBullets.length){
    const PLAYER_ACTOR_RE = new RegExp(`^\\s*${PLAYER_EMOJI}\\s*<b>you<\\/b>`, 'i');
    bullets.push(...playerExtraBullets.filter(b => !PLAYER_ACTOR_RE.test(b)));
    playerExtraBullets = [];          // reset buffer
  }

  // === PLAYER ACTION ===
  const playerLine = applyPlayerAction(parsePlayerInput(playerCmd || 'wait'));   // <-- rename
  // (don’t push it into bullets!)

  /* === SPAWN LOGIC =================================================== */
  if (turn === 1){                       // first-turn crowd seeding
    for (let i = 0; i < 3; i++){
      const npc = spawnNPC();
      if (npc){
        bullets.push(`${fmtActor(npc)} ${pick(getActionVerbs('spawn'))}.`);
      }
    }
  }

  if (turn % SPAWN_INTERVAL === 0){

    /* — NPC spawn (narrated) — */
    if (turn % SPAWN_INTERVAL === 0) {
      if (world.npcs.filter(n => n.alive).length < MAX_NPCS) {
        const npc = spawnNPC();
        if (npc) bullets.push(`${fmtActor(npc)} ${pick(getActionVerbs("spawn"))}.`);
      }
    }

    // clean accidental dupes before we attempt any spawn
    dedupeLooseObjects();

    /* — object spawn (silent) — */
    if (world.objects.filter(o => o.inWorld && !o.heldBy).length < MAX_OBJECTS){
      spawnObject();      // no bullet—just exists in the world now
    }
  }

  /* ------------------------------------------------ NPC ACTIONS ----- */
  /* scrub any stray non-NPCs (objects/tokens) each turn */
  purgeNonNpcActors?.();

  /* only real, living NPCs get to act this turn */
  const npcOrder = shuffle((world.npcs || []).filter(isRealNpc));
  const killedThisTurn = new Set();

  for (const npc of npcOrder) {
    // safety: skip anything not a real/live NPC, or already killed earlier this turn
    if (!isRealNpc(npc) || !npc.alive || killedThisTurn.has(npc.name)) continue;

    // Only emote while bound *and not being held as a token*
    if (npc.bound) {
      if (!isBoundHeld?.(npc.name)) {
        bullets.push(`${fmtActor(npc)} ${pick(getActionVerbs('anything while bound'))}.`);
      }
      continue;
    }
    const { type, target, object } = decideNpcAction(npc);

    // if target just died earlier in this turn, silently skip this action
    if (target && (killedThisTurn.has(target.name) || target.alive === false)) continue;

    switch (type) {
      /* ───────────── idle ───────────────────────────────────────────── */
      case 'idle': {
        const verb = pick(getActionVerbs('idle'));
        bullets.push(`${fmtActor(npc)} ${verb}.`);
        break;
      }

      /* ───────────── idle2 ──────────────────────────────────────────── */
      case 'idle2': {
        const verb = pick(getActionVerbs('idle2'));
        bullets.push(`${fmtActor(npc)} ${verb}.`);
        break;
      }

      /* ───────────── harass (make sus) ──────────────────────────────── */
      case 'harass': {
        const verb = pick(getActionVerbs('becoming sus'));
        bullets.push(`${fmtActor(npc)} ${verb} ${fmtTarget(target)}.`);
        escalate(npc.name, target.name, 'sus');
        setAggressor(target, npc.name);
        break;
      }

      /* ───────────── steal / take ─────────────────────────────────────── */
      case 'steal': {
        const victimIsPlayer = target && target.name === PLAYER_ID;
        const victimInv = victimIsPlayer
          ? (world.player.inventory || [])
          : (target && target.inventory) ? target.inventory : [];

        // ❶ Prefer stealing from the victim’s inventory (player or NPC)
        if (target && victimInv.length) {
          const objName = pick(victimInv);
          const tok     = findBoundTokenByName(objName);                    // if it's a bound person
          const objDef  = tok ? null : (OBJECTS_TABLE.find(o => o.name === objName) || { emoji: '' });
          const success = Math.random() < 0.7;

          if (success) {
            // remove from victim (strings only)
            if (victimIsPlayer) {
              world.player.inventory = world.player.inventory.filter(n => n !== objName);
            } else {
              target.inventory = target.inventory.filter(n => n !== objName);
            }

            // give to thief
            if (tok) {
              transferBoundToken(tok.name, npc.name);                       // custody transfer
            } else {
              npc.inventory.push(objName);
            }

            const emojiPiece = tok ? tok.emoji : (objDef.emoji || '');
            const verb = pick(getActionVerbs('steal'));
            bullets.push(`${fmtActor(npc)} ${verb} ${emojiPiece} <b>${objName}</b> from ${fmtTarget(target)}.`);

            escalate(npc.name, target.name, 'hostile');
            setAggressor(target, npc.name);

          } else {
            bullets.push(`${fmtActor(npc)} tries to steal from ${fmtTarget(target)} but fails.`);
            const newRel = escalate(npc.name, target.name, 'sus');
            pushRelationChange(bullets, npc.name, target.name, newRel);
          }
          break;
        }

        // ❷ Otherwise swipe a loose object/token from the world
        const loose = world.objects.find(o => o.inWorld && !o.heldBy);
        if (loose) {
          const verb = pick(getActionVerbs('steal'));
          bullets.push(`${fmtActor(npc)} ${verb} ${loose.emoji} <b>${loose.name}</b>.`);

          if (loose.isBoundNPC) {
            // pickup bound person (custody)
            transferBoundToken(loose.name, npc.name);
          } else {
            npc.inventory.push(loose.name);
            loose.inWorld = false;
            loose.heldBy  = npc.name;
          }
        } else {
          bullets.push(`${fmtActor(npc)} feels lacking.`);
        }
        break;
      }

      /* ───────── assault (bare-handed) ──────────────────────────── */
      case 'assault': {
        const verb = pick(getActionVerbs('assault (no weapon)'));
        let line = `${fmtActor(npc)} ${verb} ${fmtTarget(target)}.`;

        // bound target ⇒ guaranteed death (never kills the player)
        const forcedKill = target.bound && target.name !== PLAYER_ID;
        if (forcedKill) {
          const killV = pick(getActionVerbs('killed (with attack)')); // mutilates/…
          line += ` ${npc.emoji} <b>${npc.name}</b> ${killV} ${fmtTarget(target)}.`;
        }

        // push attack line first
        bullets.push(line);

        // then apply death side-effects + 💀 line (only if we killed)
        if (forcedKill) {
          target.alive = false;
          if (target.boundItem) {
            world.objects.push({ ...target.boundItem, inWorld:true, heldBy:null });
            target.boundItem = null;
          }
          pushDeathLine(bullets, target);
          world.deaths++;
          world.objects.push({ name:'body', emoji:'💀', inWorld:true, heldBy:null });
        }

        escalate(npc.name, target.name, 'hostile');
        setAggressor(target, npc.name);
        world.violence++;
        break;
      }

      /* ───────────── bind (rope, zip tie, etc.) ─────────────────────── */
      case 'bind': {
        // NPCs may not bind the player — reroute to assault
        if (target && (target.name === PLAYER_ID || (target.name||'').toLowerCase() === 'you')) {
          const verb = pick(getActionVerbs('assault (no weapon)'));
          bullets.push(`${fmtActor(npc)} ${verb} ${fmtTarget(target)}.`);
          escalate(npc.name, target.name, 'hostile');
          setAggressor(target, npc.name);
          world.violence++;
          break;
        }

        const objDef = OBJECTS_TABLE.find(o => o.name === object && o.type === 'bind');
        if (!objDef) {
          // no bind tool? fall back to bare-handed assault instead of fake “bind miss”
          const verb = pick(getActionVerbs('assault (no weapon)'));
          bullets.push(`${fmtActor(npc)} ${verb} ${fmtTarget(target)}.`);
          escalate(npc.name, target.name, 'hostile');
          setAggressor(target, npc.name);
          world.violence++;
          break;
        }

        const bindV   = pick(getActionVerbs('bind'));               // attacker’s attempt
        const success = Math.random() < 0.8;

        if (success) {
          // success: single bind line
          bullets.push(
            `${fmtActor(npc)} ${bindV} ${fmtTarget(target)} ` +
            `with ${objDef.emoji} <b>${objDef.name}</b>.`
          );
          target.bound     = true;
          target.boundItem = objDef;
          npc.inventory    = npc.inventory.filter(n => n !== objDef.name);
          escalate(npc.name, target.name, 'hostile');
          setAggressor(target, npc.name);
          world.violence++;
          createBoundToken(target, npc.name);   // target becomes a carried token (object)

        } else {
          // failure: (1) attacker’s attempt, then (2) victim evasion using “missed (by bind)”
          bullets.push(
            `${fmtActor(npc)} ${bindV} ${fmtTarget(target)} ` +
            `with ${objDef.emoji} <b>${objDef.name}</b>.`
          );
          const evadeV = pick(getActionVerbs('missed (by bind)'));  // victim’s verbs (evades/dodges…)
          bullets.push(
            `${target.emoji}  <b>${target.name}</b> ${evadeV} ` +
            `${fmtActor(npc)}.`
          );

          const newRel = escalate(npc.name, target.name, 'sus');
          setAggressor(target, npc.name);       // failed attempt still provokes retaliation
          pushRelationChange?.(bullets, npc.name, target.name, newRel);
        }
        break;
      }
      /* ────────── beat (melee weapon) — actor-centric single line ────── */
      case 'beat': {
        const objDef = OBJECTS_TABLE.find(o => o.name === object && o.type !== 'bind');
        if (!objDef) {
          const verb = pick(getActionVerbs('assault (no weapon)'));
          bullets.push(`${fmtActor(npc)} ${verb} ${fmtTarget(target)}.`);
          escalate(npc.name, target.name, 'hostile');
          setAggressor(target, npc.name);
          world.violence++;
          break;
        }

        // decide outcome (bound victim ⇒ guaranteed kill; player never dies)
        const forcedKill = target.bound && target.name !== PLAYER_ID;
        const randomKill = !forcedKill && target.name !== PLAYER_ID && Math.random() < 0.25;
        const isKill     = forcedKill || randomKill;

        const verb = pick(getActionVerbs(isKill ? 'killed (with attack)' : 'hit (with attack)'));
        const line = `${fmtActor(npc)} ${verb} ${fmtTarget(target)} ` +
                     `with ${objDef.emoji} <b>${objDef.name}</b>.`;
        bullets.push(line);

        if (isKill) {
          target.alive = false;
          if (target.boundItem) {
            world.objects.push({ ...target.boundItem, inWorld:true, heldBy:null });
            target.boundItem = null;
          }
          pushDeathLine(bullets, target);               // 💀 <NPC> is dead.
          world.deaths++;
          world.objects.push({ name:'body', emoji:'💀', inWorld:true, heldBy:null });
        }

        escalate(npc.name, target.name, 'hostile');
        setAggressor(target, npc.name);
        world.violence++;
        break;
      }

      /* ────────── throw / projectile — actor-centric single line ─────── */
      case 'throw': {
        const objDef = OBJECTS_TABLE.find(o => o.name === object && o.type === 'projectile');
        if (!objDef) {
          const missV = pick(getActionVerbs('misses'));
          bullets.push(`${fmtActor(npc)} ${missV} ${fmtTarget(target)}.`);
          escalate(npc.name, target.name, 'sus');
          break;
        }

        const hit = Math.random() < 0.75;
        let didKill = false;

        if (hit) {
          const forcedKill = target.bound && target.name !== PLAYER_ID;
          const randomKill = !forcedKill && target.name !== PLAYER_ID && Math.random() < 0.30;
          didKill = forcedKill || randomKill;

          const verb = pick(getActionVerbs(didKill ? 'killed (with attack)' : 'hit (with attack)'));
          bullets.push(
            `${fmtActor(npc)} ${verb} ${fmtTarget(target)} ` +
            `with ${objDef.emoji} <b>${objDef.name}</b>.`
          );

          if (didKill) {
            target.alive = false;
            if (target.boundItem) {
              world.objects.push({ ...target.boundItem, inWorld:true, heldBy:null });
              target.boundItem = null;
            }
            pushDeathLine(bullets, target);
            world.deaths++;
            world.objects.push({ name:'body', emoji:'💀', inWorld:true, heldBy:null });
          }

          escalate(npc.name, target.name, 'hostile');
          world.violence++;
        } else {
          const missV = pick(getActionVerbs('misses'));
          bullets.push(
            `${fmtActor(npc)} ${missV} ${fmtTarget(target)} ` +
            `with ${objDef.emoji} <b>${objDef.name}</b>.`
          );
          escalate(npc.name, target.name, 'sus');
        }

        // projectile always leaves the hand
        npc.inventory = npc.inventory.filter(n => n !== objDef.name);
        world.objects.push({ name: objDef.name, emoji: objDef.emoji, inWorld:true, heldBy:null });

        setAggressor(target, npc.name);
        break;
      }

      /* ───────────── help / friendly assist ─────────────────────────── */
      case 'help': {
        const verb = pick(getActionVerbs('help (friendly, no target)'));
        bullets.push(`${fmtActor(npc)} ${verb} ${fmtTarget(target)}.`);

        // Lock in friendliness both ways and narrate the change
        ensureRelation(npc.name, target.name);
        setRelation(npc.name,    target.name, RELATION.FRIENDLY);
        setRelation(target.name, npc.name,    RELATION.FRIENDLY);
        pushRelationChange(bullets, npc.name, target.name, RELATION.FRIENDLY);

        npc.lastPartner = target.name;
        break;
      }

      /* ───────── apologize (NPC → NPC/player) ───────────────────────── */
      case 'apologize': {
        const curRel  = getRelation(npc.name, target.name);
        const verbAp  = pick(getActionVerbs('apologize'));
        const verbRej = pick(getActionVerbs('reject apology'));

        bullets.push(`${fmtActor(npc)} ${verbAp} ${fmtTarget(target)}.`);

        // Acceptance: 25% if relationship is sus/hostile, else auto-accept when not negative
        const canImprove = (curRel === RELATION.HOSTILE || curRel === RELATION.SUSPICIOUS);
        const accepted   = canImprove ? (Math.random() < 0.25) : true;

        if (accepted) {
          const next = (curRel === RELATION.HOSTILE) ? RELATION.SUSPICIOUS
                     : (curRel === RELATION.SUSPICIOUS) ? RELATION.FRIENDLY
                     : RELATION.FRIENDLY;
          setRelation(npc.name, target.name, next);
          setRelation(target.name, npc.name, next);
          pushRelationChange(bullets, npc.name, target.name, next);
        } else {
          bullets.push(`${fmtTarget(target)} ${verbRej} ${fmtActor(npc)}.`);
        }

        npc.lastPartner = target.name;
        break;
      }

      /* default → idle so nobody is silent */
      default: {
        const verb = pick(getActionVerbs('idle'));
        bullets.push(`${fmtActor(npc)} ${verb}.`);
      }
    }
  }

  pruneDeadNPCs();

  // === MOOD TEXT ===
  // Blanket resync so pickMoodText() reads fresh, truthful state.
  resyncWorldMoodVars();

  let moodText = pickMoodText();

  // === PROMPT ===
  let promptText = pickMoodSequence(MOOD_TEXT.prompt);

  // reset theft flags for the next turn
  world.npcs.forEach(n => { n.lastStolenBy = null; n.lastStolenWhat = null; });

  // ── new “spawn first, then any bullets at you, then everything else” sort
  const spawnVerbs = getActionVerbs("spawn");
  function rankLine(line) {
    if (spawnVerbs.some(v => line.includes(` ${v}`))) return 0;
    if (line.includes("<b>you</b>") || line.includes(PLAYER_EMOJI)) return 1;
    return 2;
  }
  bullets.sort((a, b) => rankLine(a) - rankLine(b));

  // merge causal bullets
  bullets = groupBullets(bullets);

  // === HISTORY ===
  world.turnHistory.push({ bullets, moodText, promptText });

  // finally render
  renderTurn(
    turn,
    playerLine,   // player line (may be an empty string)
    bullets,      // NPC bullets only
    moodText,
    promptText,
    onFinish
  );
}

// --- 5. Flexible Bullet Formatting ---
function getActionVerbs(type) {
  const row = BULLET_ACTIONS.find(a => a.type === type);
  if (row) return row.verbs;

  // Dev aid: warn and heuristically fall back to the closest canonical row
  console.warn('[BULLET_ACTIONS] Unknown verb type:', type);
  if (/kill/i.test(type)) return (BULLET_ACTIONS.find(a => a.type === 'killed (with attack)') || {}).verbs || ['dead'];
  if (/hit/i.test(type))  return (BULLET_ACTIONS.find(a => a.type === 'hit (with attack)')     || {}).verbs || ['hits'];
  if (/miss/i.test(type)) return (BULLET_ACTIONS.find(a => a.type === 'misses')                 || {}).verbs || ['misses'];

  // Final fallback keeps the sim moving but won’t output “does something”
  return (BULLET_ACTIONS.find(a => a.type === 'idle') || {}).verbs || ['mumbles'];
}

function getObjectEmoji(objName) {
  let obj = OBJECTS_TABLE.find(o => o.name === objName);
  return obj ? obj.emoji : "";
}

/* Return an array of verb-strings (lower-case) that map to any of
   the supplied ACTION constants. */
function verbsForActions(...actions){
  return Object.entries(PLAYER_VERB_MAP)
               .filter(([, act]) => actions.includes(act))
               .map(([verb]) => verb.toUpperCase());
}

// ——— right after you define PLAYER_EMOJI etc. ———
/**
 * Render an NPC (or player) as “emoji [+bindEmoji] the <b>Name</b>”
 */
function fmtActor(npc){
  if (!npc) return '';
  const extra = (npc.bound && npc.boundItem) ? ` ${npc.boundItem.emoji}` : '';
  return `${npc.emoji}${extra} <b>${npc.name}</b>`;
}

/**
 * Renders a single bullet of the form:
 *   [Actor] [verb] [with/at object] [at target].
 * Automatically prefixes the “the” and any bound-item emoji.
 */
function formatActionBullet(npc, targetNPC, action, verb, obj) {
  const actor     = fmtActor(npc);
  const target    = targetNPC ? fmtTarget(targetNPC) : '';
  const objectStr = obj ? `${obj.emoji}  <b>${obj.name}</b>` : '';

  let s = actor;

  if (verb) {
    s += ` ${verb}`;
  }

  // handle “with” vs “at”
  if (action.withObj === "with" && objectStr) {
    s += ` with ${objectStr}`;
  }
  if (action.withObj === "at" && objectStr && target) {
    s += ` ${objectStr} at ${target}`;
  } else if (verb && target) {
    // default case: just append target
    s += ` ${target}`;
  }

  s += ".";
  return s;
}

// --- Utility: Shuffle ---
function shuffle(array) {
  // Fisher-Yates
  let a = array.slice();
  for (let i = a.length - 1; i > 0; i--) {
    let j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

// --- 6. Mood Selection ---
function pickMoodText() {
  const active = activeMoodKeys();
  const pool   = active.length ? active : ['random_2', 'random_3'];   // fallback

  // choose 2-4 unique categories per turn
  const catCnt = Math.min(4, Math.max(2, pool.length));
  const cats   = shuffle(pool).slice(0, catCnt);

  return cats
    .map(cat => pickMoodSequence(MOOD_TEXT[cat]))
    .join(' ');
}

// --- 7. UI Rendering & Initialization ---
// --- TESTING: fast render, split bullets into 2 sections, keep last 10 ---
// function renderTurn(turnNum, playerLine, bullets, moodText, promptText, onFinish) {
//   const chatHistory = document.getElementById('chat-history');
//   const nextTurnBtn = document.getElementById('next-turn');
//   nextTurnBtn.textContent = '\u2B06';
//   nextTurnBtn.disabled = true;
//   if (typeof running !== "undefined") running = true;

//   // ---------- helpers ----------
//   const isToPlayer = (line) => line.includes('<b>you</b>') || line.includes(PLAYER_EMOJI);
//   const safe = (a)=>Array.isArray(a)?a:[];
//   const verbs = (t)=> safe((typeof getActionVerbs==='function'?getActionVerbs(t):[])||[]);
//   const hasAny = (s, list)=> list.some(v => new RegExp(`\\b${v.replace(/[.*+?^${}()|[\\]\\\\]/g,'\\$&')}\\b`,'i').test(s));

//   function leadingActorName(html){
//     const m = html.match(/^\s*[^<]*<b>([^<]+)<\/b>/i);
//     return m ? m[1] : null;
//   }
//   function actorEmojiByName(name){
//     if (!name) return '';
//     const npc = (world?.npcs||[]).find(n => n.name === name);
//     return npc ? npc.emoji : '';
//   }
//   function blocks5(score01to10){
//     const clamped = Math.max(0, Math.min(10, score01to10|0));
//     const filled = Math.max(0, Math.min(5, Math.round(clamped/2))); // 0..5
//     const empty  = 5 - filled;
//     return '▮'.repeat(filled) + '▯'.repeat(empty);
//   }

//   // ---- compute summary from bullets ----
//   function buildSummary(bullets){
//     const deathCount   = bullets.filter(b => /^\s*💀/.test(b)).length;

//     // arrests (successful binds; exclude evade/miss)
//     const bindVerbs    = verbs('bind');
//     const missBind     = verbs('missed (by bind)');
//     const arrestCount  = bullets.filter(b => hasAny(b, bindVerbs) && !hasAny(b, missBind)).length;

//     // attacks (assaults, hits, kills, throws, and misses)
//     const attackVerbs  = [
//       ...verbs('assault (no weapon)'),
//       ...verbs('hit (with attack)'),
//       ...verbs('killed (with attack)'),
//       ...verbs('beat (with weapon, medium)'),
//       ...verbs('throw'),
//       ...verbs('misses')
//     ];
//     const attackCount  = bullets.filter(b => hasAny(b, attackVerbs)).length;

//     // thefts (success + fail)
//     const stealVerbs   = verbs('steal');
//     const theftSuccess = bullets.filter(b => hasAny(b, stealVerbs) && !/tries to steal/i.test(b)).length;
//     const theftFails   = bullets.filter(b => /tries to steal/i.test(b)).length;
//     const theftCount   = theftSuccess + theftFails;

//     // friends/enemies (actors who targeted YOU)
//     const warmVerbs    = [...verbs('becoming friendly'), ...verbs('help (friendly, no target)')];
//     const hostileVerbs = [
//       ...verbs('assault (no weapon)'),
//       ...verbs('hit (with attack)'),
//       ...verbs('killed (with attack)'),
//       ...verbs('steal'),
//       ...verbs('throw')
//     ];
//     const toYou = bullets.filter(isToPlayer);
//     const friends = new Set();
//     const enemies = new Set();
//     for (const line of toYou){
//       const actor = leadingActorName(line);
//       if (!actor) continue;
//       if (hasAny(line, warmVerbs))     friends.add(actor);
//       if (hasAny(line, hostileVerbs))  enemies.add(actor);
//     }

//     // Crime meter: deaths*2 + attacks + thefts - arrests  (clamped 0..10)
//     let score = (deathCount*2) + attackCount + theftCount - arrestCount;
//     score = Math.max(0, Math.min(10, score));

//     // Lines
//     const crimeLine = `Crime: ${blocks5(score)}`;
//     const statsLine = `Deaths: <b>${deathCount}</b> &bull; Attacks: <b>${attackCount}</b> &bull; Thefts: <b>${theftCount}</b> &bull; Arrests: <b>${arrestCount}</b>`;

//     const fmtList = (namesSet) => {
//       if (!namesSet || namesSet.size === 0) return '🚫 none';
//       return [...namesSet].map(n => `${actorEmojiByName(n)} <b>${n}</b>`).join(', ');
//     };
//     const relationsLine  = `Enemies: ${fmtList(enemies)} &nbsp;&nbsp;&nbsp; Friends: ${fmtList(friends)}`;

//     return { crimeLine, statsLine, relationsLine, score };
//   }

//   // ---------- layout ----------
//   const wrapper = document.createElement('div');
//   wrapper.className = 'turn-block';
//   wrapper.style.marginBottom = '1.5em';

//   // Player line (instant; style like a subheader when not a table)
//   const playerDiv = document.createElement('div');
//   playerDiv.style.margin = '0 0 0.6em 0';
//   const isTable = !!(playerLine && playerLine.includes('<table'));
//   playerDiv.innerHTML = isTable ? (playerLine || '') : md(playerLine || '');
//   if (!isTable && playerLine) playerDiv.classList.add('subhdr');
//   wrapper.appendChild(playerDiv);

//   // Split bullets
//   const toYou   = (bullets || []).filter(isToPlayer);
//   const amongNP = (bullets || []).filter(b => !isToPlayer(b));

//   // SECTION 1: to YOU
//   if (toYou.length) {
//     const hdr = document.createElement('div');
//     hdr.className = 'subhdr';
//     hdr.textContent = "";
//     wrapper.appendChild(hdr);

//     const ul1 = document.createElement('ul');
//     ul1.style.margin  = '0 0 1.0em 1.2em';
//     ul1.style.padding = '0';
//     toYou.forEach(line => {
//       const li = document.createElement('li');
//       li.style.marginBottom = '0.3em';
//       li.innerHTML = line;
//       ul1.appendChild(li);
//     });
//     wrapper.appendChild(ul1);
//   }

//   // SECTION 2: among NPCs
//   if (amongNP.length) {
//     const hdr2 = document.createElement('div');
//     hdr2.className = 'subhdr';
//     hdr2.textContent = "Here's what's happening:";
//     wrapper.appendChild(hdr2);

//     const ul2 = document.createElement('ul');
//     ul2.style.margin  = '0 0 1.0em 1.2em';
//     ul2.style.padding = '0';
//     amongNP.forEach(line => {
//       const li = document.createElement('li');
//       li.style.marginBottom = '0.3em';
//       li.innerHTML = line;
//       ul2.appendChild(li);
//     });
//     wrapper.appendChild(ul2);
//   }

//   // ===== TURN SUMMARY (after bullets, before mood) unless last action was LOOK/INVENTORY =====
//   const lastAct = world?.player?.prevAction;
//   const skipSummary = (lastAct === ACTION.LOOK || lastAct === ACTION.INVENTORY);
//   if (!skipSummary) {
//     const { crimeLine, statsLine, relationsLine } = buildSummary(bullets || []);
//     const sumHdr  = document.createElement('div');
//     sumHdr.className = 'subhdr';
//     sumHdr.textContent = "Summary";
//     wrapper.appendChild(sumHdr);

//     const sumUL = document.createElement('ul');
//     sumUL.style.margin  = '0 0 1.0em 1.2em';
//     sumUL.style.padding = '0';

//     const liCrime = document.createElement('li');
//     liCrime.style.marginBottom = '0.3em';
//     liCrime.innerHTML = crimeLine;
//     sumUL.appendChild(liCrime);

//     const liStats = document.createElement('li');
//     liStats.style.marginBottom = '0.3em';
//     liStats.innerHTML = statsLine; // spelled out, no emojis
//     sumUL.appendChild(liStats);

//     const liRel = document.createElement('li');
//     liRel.style.marginBottom = '0.3em';
//     liRel.innerHTML = relationsLine; // Enemies first, then Friends
//     sumUL.appendChild(liRel);

//     wrapper.appendChild(sumUL);
//   }

//   // Mood & Prompt (no typing in testing)
//   const moodDiv = document.createElement('div');
//   moodDiv.style.margin = '1em 0';
//   moodDiv.style.color  = '#3b444b';
//   moodDiv.innerHTML    = md(moodText || '');
//   wrapper.appendChild(moodDiv);

//   const promptDiv = document.createElement('div');
//   promptDiv.style.margin   = '1em 0 0.5em 0';
//   promptDiv.style.fontSize = '1.05em';
//   const sentences = (promptText || '').match(/[^.!?]+[.!?]*/g) || [promptText || ''];
//   const nonBold = sentences.slice(0, -1).join('').trim();
//   const last    = (sentences[sentences.length - 1] || '').trim();
//   const finalPrompt = (nonBold ? md(nonBold) + ' ' : '') + (last ? `<b>${last}</b>` : '');
//   promptDiv.innerHTML = finalPrompt;
//   wrapper.appendChild(promptDiv);

//   // mount
//   chatHistory.appendChild(wrapper);
//   chatHistory.scrollTop = chatHistory.scrollHeight;

//   // keep only last 10 turn blocks
//   while (chatHistory.children.length > 10) {
//     chatHistory.removeChild(chatHistory.firstChild);
//   }

//   if (typeof running !== "undefined") running = false;
//   nextTurnBtn.disabled = !autoMode ? false : true;
//   if (onFinish) onFinish();
// }

/* ----------------------------------------------------------------------
   PROD (typewriter; summary appears AFTER bullets, BEFORE mood)
   - “Crime: ▮▮▯▯▯”
   - Next bullet: “Deaths: N • Attacks: N • Thefts: N • Arrests: N”
   - Next bullet: “Enemies: … Friends: …” (NPC names include emoji)
   - No summary on Look/Inventory turns
   - HTML tags & entities are typed atomically (no “&nb…” flicker)
---------------------------------------------------------------------- */
function renderTurn(turnNum, playerLine, bullets, moodText, promptText, onFinish) {
  const chatHistory = document.getElementById('chat-history');
  const nextTurnBtn = document.getElementById('next-turn');
  nextTurnBtn.textContent = '\u2B06';
  nextTurnBtn.disabled = true;
  if (typeof running !== "undefined") running = true;

  const SPEED = {
    bulletChar: (window.TYPE_BULLET_MS       || 26),
    bulletGap:  (window.TYPE_BULLET_GAP_MS   || 90),
    moodDelay:  (window.TYPE_MOOD_DELAY_MS   || 300),
    moodChar:   (window.TYPE_MOOD_MS         || 22),
    promptChar: (window.TYPE_PROMPT_MS       || 20),
  };

  // ---------- helpers ----------
  const isToPlayer = (line) => line.includes('<b>you</b>') || line.includes(PLAYER_EMOJI);
  const safe = (a)=>Array.isArray(a)?a:[];
  const verbs = (t)=> safe((typeof getActionVerbs==='function'?getActionVerbs(t):[])||[]);
  const hasAny = (s, list)=> list.some(v => new RegExp(`\\b${v.replace(/[.*+?^${}()|[\\]\\\\]/g,'\\$&')}\\b`,'i').test(s));

  function leadingActorName(html){
    const m = html.match(/^\s*[^<]*<b>([^<]+)<\/b>/i);
    return m ? m[1] : null;
  }
  function actorEmojiByName(name){
    if (!name) return '';
    const npc = (world?.npcs||[]).find(n => n.name === name);
    return npc ? npc.emoji : '';
  }
  function blocks5(score01to10){
    const clamped = Math.max(0, Math.min(10, score01to10|0));
    const filled = Math.max(0, Math.min(5, Math.round(clamped/2)));
    const empty  = 5 - filled;
    return '▮'.repeat(filled) + '▯'.repeat(empty);
  }

  // Build the TL;DR summary from the turn’s bullets
  function buildSummary(bullets){
    const deathCount   = bullets.filter(b => /^\s*💀/.test(b)).length;

    // arrests (successful binds; exclude evade/miss)
    const bindVerbs    = verbs('bind');
    const missBind     = verbs('missed (by bind)');
    const arrestCount  = bullets.filter(b => hasAny(b, bindVerbs) && !hasAny(b, missBind)).length;

    // attacks (assaults, hits, kills, throws, and misses)
    const attackVerbs  = [
      ...verbs('assault (no weapon)'),
      ...verbs('hit (with attack)'),
      ...verbs('killed (with attack)'),
      ...verbs('beat (with weapon, medium)'),
      ...verbs('throw'),
      ...verbs('misses')
    ];
    const attackCount  = bullets.filter(b => hasAny(b, attackVerbs)).length;

    // thefts (success + fail)
    const stealVerbs   = verbs('steal');
    const theftSuccess = bullets.filter(b => hasAny(b, stealVerbs) && !/tries to steal/i.test(b)).length;
    const theftFails   = bullets.filter(b => /tries to steal/i.test(b)).length;
    const theftCount   = theftSuccess + theftFails;

    // friends/enemies (actors who targeted YOU)
    const warmVerbs    = [...verbs('becoming friendly'), ...verbs('help (friendly, no target)')];
    const hostileVerbs = [
      ...verbs('assault (no weapon)'),
      ...verbs('hit (with attack)'),
      ...verbs('killed (with attack)'),
      ...verbs('steal'),
      ...verbs('throw')
    ];
    const toYou = bullets.filter(isToPlayer);
    const friends = new Set();
    const enemies = new Set();
    for (const line of toYou){
      const actor = leadingActorName(line);
      if (!actor) continue;
      if (hasAny(line, warmVerbs))     friends.add(actor);
      if (hasAny(line, hostileVerbs))  enemies.add(actor);
    }

    // Crime meter: deaths*2 + attacks + thefts - arrests  (clamped 0..10)
    let score = (deathCount*2) + attackCount + theftCount - arrestCount;
    score = Math.max(0, Math.min(10, score));

    // Use Unicode characters to avoid entities during typing
    const crimeLine = `Crime: ${blocks5(score)}`;
    const statsLine = `Deaths: <b>${deathCount}</b> • Attacks: <b>${attackCount}</b> • Thefts: <b>${theftCount}</b> • Arrests: <b>${arrestCount}</b>`;

    const fmtList = (namesSet) => {
      if (!namesSet || namesSet.size === 0) return '🚫 none';
      return [...namesSet].map(n => `${actorEmojiByName(n)} <b>${n}</b>`).join(', ');
    };
    // em-space (U+2003) between the two lists; no &nbsp; entity needed
    const relationsLine  = `Enemies: ${fmtList(enemies)}\u2003Friends: ${fmtList(friends)}`;

    return { crimeLine, statsLine, relationsLine };
  }

  // Typewriter that treats *tags* and *entities* as atomic tokens (no flicker)
  function typeHTML(el, html, perChar, done){
    // Tokenize into: tags "<...>", entities "&...;", and individual codepoints
    const tokens = [];
    for (let i = 0; i < html.length; ) {
      const ch = html[i];

      // HTML tag
      if (ch === '<') {
        const j = html.indexOf('>', i);
        const chunk = (j >= 0) ? html.slice(i, j + 1) : html.slice(i);
        tokens.push(chunk);
        i += chunk.length;
        continue;
      }

      // HTML entity
      if (ch === '&') {
        const j = html.indexOf(';', i);
        if (j > i) {
          tokens.push(html.slice(i, j + 1)); // whole &…; at once
          i = j + 1;
          continue;
        }
      }

      // Single Unicode code point (avoid splitting emoji surrogate pairs)
      const cp = html.codePointAt(i);
      const char = String.fromCodePoint(cp);
      tokens.push(char);
      i += char.length;
    }

    let buf = '';
    let k = 0;
    (function step(){
      if (k >= tokens.length) {
        el.innerHTML = buf;
        done && done();
        return;
      }
      const t = tokens[k++];
      buf += t;
      el.innerHTML = buf;
      chatHistory.scrollTop = chatHistory.scrollHeight;

      // Tags/entities -> no delay; plain chars -> perChar delay
      const isInstant = (t[0] === '<') || (t[0] === '&');
      setTimeout(step, isInstant ? 0 : perChar);
    })();
  }

  // ---------- layout ----------
  const wrapper = document.createElement('div');
  wrapper.className = 'turn-block';
  wrapper.style.marginBottom = '1.5em';

  // Player line (instant; style like a subheader when not a table)
  const playerDiv = document.createElement('div');
  playerDiv.style.margin = '0 0 0.6em 0';
  const isTable = !!(playerLine && playerLine.includes('<table'));
  playerDiv.innerHTML = isTable ? (playerLine || '') : md(playerLine || '');
  if (!isTable && playerLine) playerDiv.classList.add('subhdr');
  wrapper.appendChild(playerDiv);

  // Split bullets into “to you” vs “among NPCs”
  const toYou   = (bullets || []).filter(isToPlayer);
  const amongNP = (bullets || []).filter(b => !isToPlayer(b));

  // Headers + ULs (created now; we type content later)
  let ulYou = null, ulNP = null, hdrNP = null;
  if (toYou.length) {
    const hdr = document.createElement('div');
    hdr.className = 'subhdr';
    hdr.textContent = "";
    wrapper.appendChild(hdr);

    ulYou = document.createElement('ul');
    ulYou.style.margin = '0 0 1.0em 1.2em';
    ulYou.style.padding = '0';
    wrapper.appendChild(ulYou);
  }
  if (amongNP.length) {
    hdrNP = document.createElement('div');
    hdrNP.className = 'subhdr';
    hdrNP.textContent = ""; // typed right before that section
    wrapper.appendChild(hdrNP);

    ulNP = document.createElement('ul');
    ulNP.style.margin = '0 0 1.0em 1.2em';
    ulNP.style.padding = '0';
    wrapper.appendChild(ulNP);
  }

  // Summary (after bullets, before mood), unless Look/Inventory
  const lastAct = world?.player?.prevAction;
  const skipSummary = (lastAct === ACTION.LOOK || lastAct === ACTION.INVENTORY);
  const sumHdr  = document.createElement('div'); sumHdr.className = 'subhdr'; sumHdr.textContent = "";
  const sumUL   = document.createElement('ul'); sumUL.style.margin  = '0 0 1.0em 1.2em'; sumUL.style.padding = '0';
  wrapper.appendChild(sumHdr); wrapper.appendChild(sumUL);

  // Mood & Prompt containers
  const moodDiv = document.createElement('div');
  moodDiv.style.margin = '1em 0';
  moodDiv.style.color  = '#3b444b';
  wrapper.appendChild(moodDiv);

  const promptDiv = document.createElement('div');
  promptDiv.style.margin   = '1em 0 0.5em 0';
  promptDiv.style.fontSize = '1.05em';
  wrapper.appendChild(promptDiv);

  chatHistory.appendChild(wrapper);
  chatHistory.scrollTop = chatHistory.scrollHeight;

  // ---- type lists sequentially (create <li> only when needed) ----
  function typeList(lines, ul, idx, next){
    if (!lines.length || !ul) return next();
    if (idx >= lines.length)  return next();
    const li = document.createElement('li');
    li.style.marginBottom = '0.3em';
    ul.appendChild(li);
    typeHTML(li, lines[idx], SPEED.bulletChar, () => {
      setTimeout(() => typeList(lines, ul, idx + 1, next), SPEED.bulletGap);
    });
  }

  function typeSummaryThenMood(){
    if (skipSummary) { setTimeout(typeMood, SPEED.moodDelay); return; }
    const { crimeLine, statsLine, relationsLine } = buildSummary(bullets || []);

    typeHTML(sumHdr, "Summary:", SPEED.bulletChar, () => {
      const li1 = document.createElement('li'); li1.style.marginBottom='0.3em'; sumUL.appendChild(li1);
      typeHTML(li1, crimeLine, SPEED.bulletChar, () => {
        const li2 = document.createElement('li'); li2.style.marginBottom='0.3em'; sumUL.appendChild(li2);
        typeHTML(li2, statsLine, SPEED.bulletChar, () => {
          const li3 = document.createElement('li'); li3.style.marginBottom='0.3em'; sumUL.appendChild(li3);
          typeHTML(li3, relationsLine, SPEED.bulletChar, () => {
            setTimeout(typeMood, SPEED.moodDelay);
          });
        });
      });
    });
  }

  function typeMood(){
    const moodHTML = md(moodText || '');
    typeHTML(moodDiv, moodHTML, SPEED.moodChar, typePrompt);
  }

  function typePrompt(){
    const sentences = (promptText || '').match(/[^.!?]+[.!?]*/g) || [promptText || ''];
    const nonBold = sentences.slice(0, -1).join('').trim();
    const last    = (sentences[sentences.length - 1] || '').trim();
    const html    = (nonBold ? md(nonBold) + ' ' : '') + (last ? `<b>${last}</b>` : '');
    typeHTML(promptDiv, html, SPEED.promptChar, finish);
  }

  function finish(){
    nextTurnBtn.disabled = !autoMode ? false : true;
    if (typeof running !== "undefined") running = false;

    chatHistory.scrollTop = chatHistory.scrollHeight;
    while (chatHistory.children.length > 10) {
      chatHistory.removeChild(chatHistory.firstChild);
    }
    onFinish && onFinish();
  }

  // sequence: to-you bullets → (type header) among-NPC bullets → SUMMARY → mood → prompt
  typeList(toYou, ulYou, 0, () => {
    if (amongNP.length && hdrNP) {
      typeHTML(hdrNP, "Here's what's happening:", SPEED.bulletChar, () => {
        typeList(amongNP, ulNP, 0, typeSummaryThenMood);
      });
    } else {
      typeSummaryThenMood();
    }
  });
}

// --- 8. Run! ---
// UI mode/runner for auto/manual
let autoMode = true;
let pendingCommand = 'wait';   // default when player hits enter with empty box
let steps = Infinity;
let t = 0;
let running = false;

// DOM refs
const chatHistory = document.getElementById('chat-history');
const nextTurnBtn = document.getElementById('next-turn');
const autoToggle = document.getElementById('auto-mode');

// Flexible turn runner
function runStep() {
  if (t >= steps) { nextTurnBtn.disabled = true; return; }

  running = true;
  const cmd = commandQueue.length ? commandQueue.shift() : 'wait';

  const { action } = parsePlayerInput(cmd);
  if (isMetaAction(action)) {
    /* just render the meta output, no turn++, no NPC actions */
    const playerLine = applyPlayerAction({ action, target:null, item:null });
    renderTurn('--', playerLine, [], '', '', () => {
      running = false;
      nextTurnBtn.disabled = false;     // allow immediate next command
    });
    return;      // skip normal turn logic
  }

  nextTurn(cmd, () => {
    t++;
    running = false;
    nextTurnBtn.disabled = false;   // always enabled for manual play
  });
}

// --- UI control handlers ---
autoToggle.addEventListener('change', (e) => {
  nextTurnBtn.disabled = autoToggle.checked;
});

nextTurnBtn.addEventListener('click', () => {
  if (!running && t < steps) runStep();
});

/* =================================================================== *
 *  🔹 AUTO-PLAYER MODULE  (v2: turn-synchronous)                       *
 * =================================================================== */
(function initAutoPlayer(){

  /* --- RE-HOME the player input field ----------------------------- */
  (function(){

    /* remove the old hidden bar if it exists */
    const oldControls = document.getElementById('submit-cmd')?.parentElement;
    if (oldControls) oldControls.remove();

    /* locate <div class="chat-control"> … ➤ button … </div> */
    const chatCtrl = document.querySelector('.chat-control');
    const nextBtn  = document.getElementById('next-turn');

    /* create / insert a visible input just before the ➤ button */
    const newInput = document.createElement('input');
    newInput.id   = 'player-cmd';
    newInput.type = 'text';
    newInput.placeholder = '';
    newInput.className   = 'auto-player-input';

    chatCtrl.insertBefore(newInput, nextBtn);
  })();

  const cmdInput = document.getElementById('player-cmd');
  const chatHist = document.getElementById('chat-history');

  const TYPE_DELAY  = 500;       // ms per char when typing
  const TURN_DELAY  = 3000;     // ms to wait *after* a turn fully renders
  let   turnCount   = 0;
  let   typing      = false;    // typing animation flag

  /* -------- helper: choose a command the player will type ---------- */
  function pickPlayerCommand(){

    // only consider living NPCs when picking a foe
    const aliveNPCs = world.npcs.filter(n => n.alive);

    /* ~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~ *
     * 1.  Build verb lists ONCE (first call)                          *
     * ~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~ */
    if (!pickPlayerCommand._ready){
      pickPlayerCommand.byAction = Object.values(ACTION).reduce((m,a)=>{m[a]=[];return m;},{});
      for (const [phrase, act] of Object.entries(PLAYER_VERB_MAP)){
        pickPlayerCommand.byAction[act].push(phrase);
      }
      pickPlayerCommand._ready = true;
    }
    const V = pickPlayerCommand.byAction;   // alias

    /* ~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~ *
     * 2.  Periodic look / inventory                                   *
     * ~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~ */
    if (turnCount % 3 === 0 && Math.random() < 0.5){
      return Math.random() < 0.5
           ? pick(V[ACTION.LOOK])
           : pick(V[ACTION.INVENTORY]);
    }

    /* ~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~ *
     * 3.  Analyse world & inventory                                   *
     * ~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~ */
    const invDefs = world.player.inventory
          .map(n => OBJECTS_TABLE.find(o => o.name === n))
          .filter(Boolean);

    const haveBind       = invDefs.filter(d => d.type === 'bind');
    const haveProjectile = invDefs.filter(d => d.type === 'projectile');
    const haveWeapon     = invDefs.length;

    /* choose a target NPC (hostile > last aggressor > random) */
    let foe = aliveNPCs.find(n => n.lastAggressor === 'you');
    if (!foe) foe = aliveNPCs.find(n => getRelation('you',n.name) === RELATION.HOSTILE);
    const npcName = foe
      ? foe.name
      : (aliveNPCs.length ? pick(aliveNPCs).name : null);

    /* ~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~ *
     * 4.  Build an ACTION candidate list                              *
     * ~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~ */
    const pool = [ACTION.WAIT];

    /* take/drop if meaningful */
    if (world.objects.some(o=>o.inWorld && !o.heldBy)) pool.push(ACTION.TAKE);
    if (world.player.inventory.length)                 pool.push(ACTION.DROP);

    /* attacks require target */
    if (npcName){
      pool.push(ACTION.HARASS, ACTION.ASSAULT);
      if (haveWeapon)      pool.push(ACTION.BEAT);
      if (haveBind.length) pool.push(ACTION.BIND);
      if (haveProjectile.length) pool.push(ACTION.TOSS, ACTION.USE);
    }

    const action = pick(pool);

    /* ~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~ *
     * 5.  Compose the actual TEXT using a random verb phrase          *
     *     (typing module will uppercase for you)                      *
     * ~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~ */
    const verbPhrase = pick(V[action]);
    const OBJ_FIRST  = [ACTION.TOSS, ACTION.USE];

    // TAKE
    if (action === ACTION.TAKE){
      const loose = world.objects.find(o => o.inWorld && !o.heldBy);
      return loose ? `${verbPhrase} ${loose.name}` : pick(V[ACTION.WAIT]);
    }
    // DROP
    if (action === ACTION.DROP){
      const item = world.player.inventory[0];
      return item ? `${verbPhrase} ${item}` : pick(V[ACTION.WAIT]);
    }
    // PASSIVE
    if ([ACTION.WAIT, ACTION.LOOK, ACTION.INVENTORY].includes(action)){
      return verbPhrase;
    }
    // SIMPLE ATTACK (no object)
    if ([ACTION.HARASS, ACTION.ASSAULT].includes(action) && npcName){
      return `${verbPhrase} ${npcName}`;
    }
    // ATTACK WITH OBJECT
    if ([ACTION.BEAT, ACTION.BIND, ACTION.TOSS, ACTION.USE].includes(action) && npcName){
      let objName = null;
      if (action === ACTION.BIND)      objName = pick(haveBind).name;
      else if (action === ACTION.BEAT) objName = pick(invDefs).name;
      else                             objName = pick(haveProjectile).name;
      if (!objName) return pick(V[ACTION.WAIT]);

      if (OBJ_FIRST.includes(action)) {
        // for “throw” use “at”, but for “use” use “on”
        const preposition = (action === ACTION.USE ? 'on' : 'at');
        return `${verbPhrase} ${objName} ${preposition} ${npcName}`;
      } else {
        return `${verbPhrase} ${npcName} with ${objName}`;
      }
    }

    // fallback
    return pick(V[ACTION.WAIT]);
  }

  /* -------- helper: add right-aligned bubble ---------------------- */
  function renderPlayerBubble(txt){
    const div = document.createElement('div');
    div.className = 'player-bubble';
    div.textContent = txt;
    chatHist.appendChild(div);
    chatHist.scrollTop = chatHist.scrollHeight;
  }

  /* -------- helper: type text, CAPITALISE, then submit ------------- */
  function typeAndSubmit(cmd){
    const cmdUpper = cmd.toUpperCase();     /* NEW – all caps */

    typing = true;
    cmdInput.value = '';
    let i = 0;

    (function typeNext(){
      if (i < cmdUpper.length){
        cmdInput.value += cmdUpper[i++];
        setTimeout(typeNext, TYPE_DELAY);
      } else {
        renderPlayerBubble(cmdUpper);       /* bubble shows caps too */
        commandQueue.push(cmdUpper);        /* queue the CAPS command */
        cmdInput.value = '';               /* ← NEW: clear the field */
        typing = false;
        if (!running) runStep();            /* kick engine if idle */
      }
    })();
  }

  /* -------- main loop: fires only when safe ----------------------- */
  function scheduleLoop(){

    /* NEW guard: do nothing until the game has produced turn 1 */
    if (typeof turn !== 'undefined' && turn === 0) {
       setTimeout(scheduleLoop, 300);
       return;
     }

    /* old safety checks — unchanged */
    if (typing || running || commandQueue.length){
      setTimeout(scheduleLoop, 300);
      return;
    }

    /* ----- safe to act ----- */
    turnCount++;
    typeAndSubmit( pickPlayerCommand() );

    /* wait for turn to finish … */
    const poll = setInterval(()=>{
      if (!running && commandQueue.length === 0 && !typing){
        clearInterval(poll);
        setTimeout(scheduleLoop, TURN_DELAY);   // … then delay
      }
    }, 200);
  }

  scheduleLoop();   // kick off auto-player

  /* -------- minimal bubble CSS ------------------------------------ */
  const css = `
.player-bubble{
  max-width:60%; background:#e5f0ff; border:1px solid #b3d0ff;
  border-radius:12px 12px 0 12px; padding:6px 10px; margin:6px 0;
  align-self:flex-end; text-align:right; font-size:14px;
}
#chat-history{ display:flex; flex-direction:column; }`;
  const style = document.createElement('style');
  style.textContent = css;
  document.head.appendChild(style);

})();  /* === end AUTO-PLAYER === */

// ---- INIT ----
function resetAll() {
  t = 0;
  world = {
    npcs: [],
    objects: [],
    bodies: [],
    turnHistory: [],
    deaths: 0,
    violence:     0,   // number of violent NPC → NPC or player actions
    tension:      0,   // number of hostile or suspicious relation bumps
    properties:   0,   // player-held items
    agency:       0,    // successful player actions (non-wait)

    // keep the social graph alive
    player: {
      inventory: [],
      lastAggressor: null
    },
    relations: new Map()
  };
  chatHistory.innerHTML = "";
  running = false;
  nextTurnBtn.disabled = autoMode;
}

// ---- STARTUP ----
resetAll();
if (autoMode) runStep();
else nextTurnBtn.disabled = false;

}); // End of DOMContentLoaded

