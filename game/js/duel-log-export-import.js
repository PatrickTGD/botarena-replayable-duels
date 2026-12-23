// duel-log-export-import.js — hash, explain, export and import a duel.
// The same seed and the same two bots always produce exactly the same
// duel log; duelLogHash fingerprints that log so a replay can prove
// it is the same duel, order by order, tie-breaks included.

export function duelLogHash(log) {
  const canonical = JSON.stringify({
    seed: log.seed, bots: log.bots, orders: log.orders,
    legs: log.legs.map((leg) => ({
      seat1: leg.seat1, seat2: leg.seat2,
      rows: leg.rows.map((r) => [r.n, r.bids, r.winnerBot, r.reason, r.profit]),
    })),
    totals: log.totals, winner: log.winner,
  });
  let h1 = 0xdeadbeef, h2 = 0x41c6ce57;
  for (let i = 0; i < canonical.length; i++) {
    const ch = canonical.charCodeAt(i);
    h1 = Math.imul(h1 ^ ch, 2654435761);
    h2 = Math.imul(h2 ^ ch, 1597334677);
  }
  h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
  h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
  const hex = (h2 >>> 0).toString(16).padStart(8, "0") + (h1 >>> 0).toString(16).padStart(8, "0");
  return hex.slice(0, 12);
}

export function explainOrder(row, seatNames) {
  const [a, b] = seatNames;
  const bidText = (bid, note) => (bid === null ? "pass" : "bid " + bid) +
    (note && note !== "valid" && note !== "passed" ? " (" + note + ")" : "");
  if (row.winnerSeat === null) {
    return "Nobody wins order " + row.n + ": " + a + " " + bidText(row.bids[0], row.bidNotes[0]) +
      ", " + b + " " + bidText(row.bids[1], row.bidNotes[1]) + " — " + row.reason + ".";
  }
  const winner = seatNames[row.winnerSeat];
  const loser = seatNames[1 - row.winnerSeat];
  return winner + " wins order " + row.n + " (" + row.reason + "): " +
    winner + " bid " + row.bids[row.winnerSeat] + " vs " + loser + " " +
    bidText(row.bids[1 - row.winnerSeat], row.bidNotes[1 - row.winnerSeat]) +
    ". Profit " + row.profit + " = bid − cost " + row.cost +
    ", capacity −" + row.size + ".";
}

export function exportDuelLogJson(log) {
  return JSON.stringify({ ...log, hash: duelLogHash(log) }, null, 2);
}

export function importDuelLogJson(text) {
  const log = JSON.parse(text);
  if (!log || log.app !== "BotArena" || !Array.isArray(log.legs) || log.legs.length !== 2) {
    throw new Error("Not a BotArena duel log (need app, seed, bots and two legs).");
  }
  for (const leg of log.legs) {
    if (!Array.isArray(leg.rows) || leg.rows.length !== 30) {
      throw new Error("A leg must hold exactly 30 orders.");
    }
  }
  const recomputed = duelLogHash(log);
  return { log, hash: recomputed, hashMatches: !log.hash || log.hash === recomputed };
}

export function downloadDuelLog(log) {
  const blob = new Blob([exportDuelLogJson(log)], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = "botarena-duel-" + log.seed + "-" + duelLogHash(log) + ".json";
  a.click();
  URL.revokeObjectURL(url);
}
