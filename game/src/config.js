// Lantern Drift GP — the cast, the items and the race rules in one place.
// Eight original night-market racers, each a colour you can pick out at a
// glance and a tiny driving personality the AI follows.

export const RACERS = [
  { name: 'YOU',    driver: 'Momo',  body: '#ffcf3f', trim: '#e2492f', skill: 1.00, aggression: 0.5 },
  { name: 'PIP',    driver: 'Pip',   body: '#39c2d7', trim: '#155e75', skill: 0.985, aggression: 0.8 },
  { name: 'SABLE',  driver: 'Sable', body: '#8b5cf6', trim: '#3b1470', skill: 1.0, aggression: 0.6 },
  { name: 'BRAM',   driver: 'Bram',  body: '#4ade80', trim: '#166534', skill: 0.97, aggression: 0.4 },
  { name: 'JUNIPER',driver: 'Juni',  body: '#fb7185', trim: '#881337', skill: 0.995, aggression: 0.7 },
  { name: 'OTTO',   driver: 'Otto',  body: '#f97316', trim: '#7c2d12', skill: 0.965, aggression: 0.9 },
  { name: 'WREN',   driver: 'Wren',  body: '#e2e8f0', trim: '#0369a1', skill: 1.01, aggression: 0.5 },
  { name: 'COCO',   driver: 'Coco',  body: '#a16207', trim: '#fef08a', skill: 0.975, aggression: 0.65 },
];

// Items read before they hit: a flame is speed, a bubble is safety, a dark
// puddle is trouble, and a seeker lantern hunts the kart in front of you.
export const ITEMS = {
  boost:  { label: 'FLAME BOOST', icon: 'flame',  colour: '#fb923c' },
  shield: { label: 'BUBBLE SHIELD', icon: 'bubble', colour: '#7dd3fc' },
  slick:  { label: 'INK SLICK', icon: 'drop', colour: '#334155' },
  seeker: { label: 'SEEKER LANTERN', icon: 'lantern', colour: '#facc15' },
  triple: { label: 'TRIPLE FLAME', icon: 'flame3', colour: '#f43f5e' },
};

// Comeback odds: the further back you run, the better the box treats you.
// Rows are race position 1..8, columns follow ITEM_ORDER.
export const ITEM_ORDER = ['boost', 'shield', 'slick', 'seeker', 'triple'];
export const ITEM_ODDS = [
  [0.10, 0.42, 0.44, 0.04, 0.00],
  [0.28, 0.30, 0.30, 0.12, 0.00],
  [0.38, 0.22, 0.20, 0.20, 0.00],
  [0.42, 0.16, 0.14, 0.24, 0.04],
  [0.40, 0.12, 0.10, 0.28, 0.10],
  [0.34, 0.10, 0.08, 0.30, 0.18],
  [0.28, 0.08, 0.06, 0.30, 0.28],
  [0.22, 0.06, 0.04, 0.30, 0.38],
];

export const RACE = {
  laps: 3,
  kartCount: 8,
  countdownSeconds: 3.6,
  trackWidth: 168,
  topSpeed: 355,          // px/s on asphalt
  boostSpeed: 505,
  offroadSpeed: 165,
  reverseSpeed: 120,
  accel: 300,
  brake: 460,
  drag: 0.55,
  steerRate: 2.55,        // rad/s at full lock, scaled by speed
  driftSteerBonus: 1.45,
  driftChargeSeconds: 1.15,
  itemBoxRespawn: 6,
  spinSeconds: 1.15,
  rocketWindowSeconds: 0.85, // press the throttle this late for a rocket start
  rocketBoostSeconds: 1.15,
  boggedSeconds: 0.9,        // holding it from the first light bogs you down
};

export function rollItem(position, rand) {
  const odds = ITEM_ODDS[Math.min(7, Math.max(0, position - 1))];
  let r = rand();
  for (let i = 0; i < ITEM_ORDER.length; i++) {
    r -= odds[i];
    if (r <= 0) return ITEM_ORDER[i];
  }
  return 'boost';
}

export function formatTime(seconds) {
  if (!Number.isFinite(seconds)) return '--:--.-';
  const m = Math.floor(seconds / 60);
  const s = seconds - m * 60;
  return `${m}:${s.toFixed(1).padStart(4, '0')}`;
}

export function ordinal(n) {
  return ['1st', '2nd', '3rd', '4th', '5th', '6th', '7th', '8th'][n - 1] || `${n}th`;
}
