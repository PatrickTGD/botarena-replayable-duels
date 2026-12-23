// reference-bots.js — the built-in deterministic bots.
// Bot interface: bid(state, rng) returns one hidden integer bid, or
// null to pass. state holds only what a bot may see: the order (size,
// ceiling, cost), its own capacity left, orders left, its own score
// and its own history. rng is seeded from the duel seed, so even the
// "random" bot replays exactly. To add a bot, write one object like
// these and push it into REFERENCE_BOTS below.

function clampBid(want, state) {
  const { order, capacityLeft } = state;
  if (capacityLeft < order.size) return null;
  const bid = Math.round(want);
  if (bid <= order.cost) return null;
  return Math.min(bid, order.ceiling);
}

export const sprintBot = {
  id: "sprint", name: "Sprint", style: "Bids low to win volume",
  blurb: "Cost + 1 on almost everything. Fills its 24 capacity fast, thin profit per order.",
  bid(state) { return clampBid(state.order.cost + 1, state); },
};

export const margeBot = {
  id: "marge", name: "Marge", style: "Bids for margin",
  blurb: "Asks cost + 6, never below 70% of the ceiling. Loses volume, keeps fat margins.",
  bid(state) {
    const want = Math.max(state.order.cost + 6, Math.ceil(state.order.ceiling * 0.7));
    return clampBid(want, state);
  },
};

export const taktikV1Bot = {
  id: "taktik-v1", name: "Taktik v1", style: "Adapts to capacity and orders left",
  blurb: "Markup shrinks as orders run out with capacity to spare; grows when capacity is scarce.",
  bid(state) {
    const { order, capacityLeft, ordersLeft } = state;
    const pressure = capacityLeft / Math.max(1, ordersLeft);
    const markup = pressure > 1.2 ? 3 : pressure > 0.7 ? 5 : 8;
    return clampBid(order.cost + markup, state);
  },
};

export const taktikV2Bot = {
  id: "taktik-v2", name: "Taktik v2", style: "Taktik, tuned: density-aware",
  blurb: "v1 plus profit-per-unit thinking: small orders get sharper bids, big orders must pay.",
  bid(state) {
    const { order, capacityLeft, ordersLeft } = state;
    const pressure = capacityLeft / Math.max(1, ordersLeft);
    const headroom = order.ceiling - order.cost;
    if (headroom <= 2 && ordersLeft > 8) return null;
    let markup = Math.max(2, Math.min(9, Math.round(headroom * 0.4)));
    if (pressure > 1.2) markup -= 1;
    if (pressure <= 0.7) markup += 2;
    if (order.size >= 4) markup += 1;
    return clampBid(order.cost + markup, state);
  },
};

export const zufallFixBot = {
  id: "zufall-fix", name: "Zufall-fix", style: "Seeded pseudo-random",
  blurb: "Uniform random valid bid from the duel seed. Same seed, same bids, every replay.",
  bid(state, rng) {
    const { order, capacityLeft } = state;
    if (capacityLeft < order.size || order.ceiling <= order.cost) return null;
    if (rng() < 0.15) return null;
    return order.cost + 1 + Math.floor(rng() * (order.ceiling - order.cost));
  },
};

export const ledgerBot = {
  id: "ledger", name: "Ledger", style: "Profit per capacity unit",
  blurb: "Only bids when the ceiling leaves at least 2 profit per unit; bids half the headroom.",
  bid(state) {
    const { order } = state;
    const headroom = order.ceiling - order.cost;
    if (headroom < order.size * 2) return null;
    return clampBid(order.cost + Math.ceil(headroom * 0.65), state);
  },
};

export const sniperBot = {
  id: "sniper", name: "Sniper", style: "Waits, then strikes late",
  blurb: "Passes early unless the margin is huge; spends its capacity in the last ten orders.",
  bid(state) {
    const { order, ordersLeft } = state;
    const headroom = order.ceiling - order.cost;
    if (ordersLeft > 10 && headroom < 12) return null;
    return clampBid(order.cost + 2, state);
  },
};

export const REFERENCE_BOTS = [
  sprintBot, margeBot, taktikV1Bot, taktikV2Bot, zufallFixBot, ledgerBot, sniperBot,
];

export function botById(id) {
  return REFERENCE_BOTS.find((b) => b.id === id) || REFERENCE_BOTS[0];
}
