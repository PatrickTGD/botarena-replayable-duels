// duel-engine-sealed-bid.js — the real BotArena engine.
// Discipline 1: sealed-bid delivery orders. Exactly 30 orders, each
// 1-5 capacity units with a price ceiling of 8-28 points. Each bot
// starts each leg with 24 capacity. Cost is 3 points per unit. A bid
// is valid only above cost, at or under the ceiling, with capacity to
// spare. Lowest valid bid wins and earns bid - cost. Equal bids go to
// the fixed seat priority: Seat 1 wins ties. Every order sequence is
// played twice with the seats swapped, so each bot holds Seat 1 once.

export const ORDERS_PER_DUEL = 30;
export const START_CAPACITY = 24;
export const COST_PER_UNIT = 3;

export function hashSeedString(text) {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

export function seededRandom(seedText) {
  let a = hashSeedString(seedText) || 1;
  return function nextRandom() {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function generateOrders(seed) {
  const rand = seededRandom("orders:" + seed);
  const orders = [];
  for (let i = 0; i < ORDERS_PER_DUEL; i++) {
    const size = 1 + Math.floor(rand() * 5);
    const ceiling = 8 + Math.floor(rand() * 21);
    orders.push({ n: i + 1, size, ceiling, cost: size * COST_PER_UNIT });
  }
  return orders;
}

export function judgeBid(bid, order, capacityLeft) {
  if (bid === null || bid === undefined) return { valid: false, why: "passed" };
  if (!Number.isInteger(bid)) return { valid: false, why: "not an integer bid" };
  if (capacityLeft < order.size) return { valid: false, why: "not enough capacity" };
  if (bid <= order.cost) return { valid: false, why: "bid not above cost " + order.cost };
  if (bid > order.ceiling) return { valid: false, why: "bid above ceiling " + order.ceiling };
  return { valid: true, why: "valid" };
}

function visibleStateFor(bot, order, leg, capacityLeft, score, history) {
  return {
    botId: bot.id,
    leg,
    order: { n: order.n, size: order.size, ceiling: order.ceiling, cost: order.cost },
    capacityLeft,
    ordersLeft: ORDERS_PER_DUEL - order.n + 1,
    score,
    history: history.map((h) => ({ ...h })),
  };
}

export function runLeg(seat1Bot, seat2Bot, orders, seed, leg) {
  const seats = [seat1Bot, seat2Bot];
  const capacity = [START_CAPACITY, START_CAPACITY];
  const score = [0, 0];
  const history = [[], []];
  const rows = [];
  for (const order of orders) {
    const bids = seats.map((bot, s) => {
      const state = visibleStateFor(bot, order, leg, capacity[s], score[s], history[s]);
      const rng = seededRandom(seed + ":" + leg + ":" + bot.id + ":" + order.n);
      let bid = null;
      try { bid = bot.bid(state, rng); } catch { bid = null; }
      return bid === undefined ? null : bid;
    });
    const verdicts = bids.map((bid, s) => judgeBid(bid, order, capacity[s]));
    let winnerSeat = null;
    let reason;
    if (verdicts[0].valid && verdicts[1].valid) {
      if (bids[0] < bids[1]) { winnerSeat = 0; reason = "lower bid wins"; }
      else if (bids[1] < bids[0]) { winnerSeat = 1; reason = "lower bid wins"; }
      else { winnerSeat = 0; reason = "equal bids — Seat 1 priority decides"; }
    } else if (verdicts[0].valid) { winnerSeat = 0; reason = "only valid bid"; }
    else if (verdicts[1].valid) { winnerSeat = 1; reason = "only valid bid"; }
    else reason = "no valid bid — order goes to nobody";
    let profit = 0;
    if (winnerSeat !== null) {
      profit = bids[winnerSeat] - order.cost;
      capacity[winnerSeat] -= order.size;
      score[winnerSeat] += profit;
    }
    const row = {
      n: order.n, size: order.size, ceiling: order.ceiling, cost: order.cost,
      bids: [bids[0], bids[1]],
      bidNotes: [verdicts[0].why, verdicts[1].why],
      winnerSeat, winnerBot: winnerSeat === null ? null : seats[winnerSeat].id,
      reason, profit,
      capacityAfter: [capacity[0], capacity[1]],
      scoreAfter: [score[0], score[1]],
    };
    rows.push(row);
    seats.forEach((bot, s) => history[s].push({
      n: order.n, size: order.size, ceiling: order.ceiling,
      myBid: bids[s], won: winnerSeat === s,
    }));
  }
  return {
    leg,
    seat1: seat1Bot.id, seat2: seat2Bot.id,
    seatPriority: "Seat 1 wins equal bids",
    rows,
    legScore: { [seat1Bot.id]: score[0], [seat2Bot.id]: score[1] },
  };
}

export function runDuel(botA, botB, seed) {
  const orders = generateOrders(seed);
  const leg1 = runLeg(botA, botB, orders, seed, 1);
  const leg2 = runLeg(botB, botA, orders, seed, 2);
  const totals = {
    [botA.id]: leg1.legScore[botA.id] + leg2.legScore[botA.id],
    [botB.id]: leg1.legScore[botB.id] + leg2.legScore[botB.id],
  };
  const winner = totals[botA.id] === totals[botB.id] ? null
    : (totals[botA.id] > totals[botB.id] ? botA.id : botB.id);
  return {
    app: "BotArena", discipline: "sealed-bid-delivery-orders", version: 1,
    seed: String(seed),
    bots: [{ id: botA.id, name: botA.name }, { id: botB.id, name: botB.name }],
    orders, legs: [leg1, leg2], totals, winner,
  };
}
