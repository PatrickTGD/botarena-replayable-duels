// arena-app-screens.js — the five BotArena screens, all driven by the
// real duel engine: Arena (live duel), Replay (step a finished duel
// from its seed), Leaderboard (round-robin), Compare versions (X vs Y
// on identical tasks), Developer (bot interface, log export/import).

import { runDuel, START_CAPACITY } from "./duel-engine-sealed-bid.js";
import { REFERENCE_BOTS, botById } from "./reference-bots.js";
import { duelLogHash, explainOrder, exportDuelLogJson, importDuelLogJson, downloadDuelLog }
  from "./duel-log-export-import.js";

const state = {
  screen: "arena",
  botA: "ledger", botB: "taktik-v2", seed: "seed-2026",
  cursor: 14, playing: false, timer: null,
  compareX: "taktik-v1", compareY: "taktik-v2",
  imported: null, importNote: "",
};
let log = runDuel(botById(state.botA), botById(state.botB), state.seed);

const $ = (sel) => document.querySelector(sel);
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
const botOptions = (sel) => REFERENCE_BOTS.map((b) =>
  `<option value="${b.id}"${b.id === sel ? " selected" : ""}>${esc(b.name)}</option>`).join("");

function refreshLog() {
  log = state.imported || runDuel(botById(state.botA), botById(state.botB), state.seed);
  $("#seedBig").textContent = log.seed;
  $("#hashBig").textContent = duelLogHash(log);
}

function flatRows() {
  return log.legs.flatMap((leg) => leg.rows.map((row) => ({ leg, row })));
}

function duelControls(replayMode) {
  return `<div class="controls">
    <label>Bot A<select id="botA">${botOptions(state.botA)}</select></label>
    <label>Bot B<select id="botB">${botOptions(state.botB)}</select></label>
    <label>Seed<input type="text" id="seedIn" value="${esc(state.seed)}" size="14"></label>
    <button class="btn primary" id="runBtn">${replayMode ? "Open replay from seed" : "Run duel"}</button>
    <button class="btn" id="randomSeed">New seed</button>
    <span class="muted">30 orders × 2 legs (seats swapped) · capacity 24 each leg · cost 3/unit · lowest valid bid wins</span>
  </div>`;
}

function bindDuelControls() {
  $("#runBtn").onclick = () => {
    state.botA = $("#botA").value; state.botB = $("#botB").value;
    state.seed = $("#seedIn").value.trim() || "seed-2026";
    state.imported = null; state.cursor = 0; stopPlay(); refreshLog(); render();
  };
  $("#randomSeed").onclick = () => {
    state.seed = "duel-" + Math.floor(Math.random() * 90000 + 10000);
    state.imported = null; state.cursor = 0; stopPlay(); refreshLog(); render();
  };
}

function botPanel(bot, seat, row, side) {
  const bid = row ? row.bids[seat] : null;
  const note = row ? row.bidNotes[seat] : "";
  const cap = row ? row.capacityAfter[seat] : START_CAPACITY;
  const score = row ? row.scoreAfter[seat] : 0;
  const won = row && row.winnerSeat === seat;
  return `<div class="botpanel ${side}${won ? " won" : ""}">
    <div class="botname">${esc(bot.name)} ${won ? "★ wins order" : ""}</div>
    <div class="botstyle">Seat ${seat + 1}${seat === 0 ? " · tie priority" : ""} — ${esc(bot.style)}</div>
    <div class="bidlab">Sealed bid</div>
    <div class="bid">${bid === null ? "PASS" : bid}</div>
    <div class="muted">${note && note !== "valid" ? esc(note) : "&nbsp;"}</div>
    <div class="bidlab">Capacity left ${cap} / ${START_CAPACITY}</div>
    <div class="meter"><i style="width:${(cap / START_CAPACITY) * 100}%"></i></div>
    <div class="stats"><span>Leg score <b>${score}</b></span>
    <span>Duel total <b>${log.totals[bot.id]}</b></span></div>
  </div>`;
}

function duelStage(replayMode) {
  const rows = flatRows();
  const cur = state.cursor > 0 ? rows[state.cursor - 1] : null;
  const leg = cur ? cur.leg : log.legs[0];
  const row = cur ? cur.row : null;
  const seatBots = [botById(leg.seat1), botById(leg.seat2)];
  const order = row || log.orders[0];
  const strip = leg.rows.map((r) => {
    const cls = r.winnerSeat === null ? "none" : r.winnerSeat === 0 ? "wa" : "wb";
    const isCur = row && r.n === row.n;
    return `<i class="${cls}${isCur ? " cur" : ""}" data-jump="${(leg.leg - 1) * 30 + r.n}" title="Order ${r.n}">${r.n}</i>`;
  }).join("");
  const winnerName = log.winner ? botById(log.winner).name : null;
  const why = row
    ? explainOrder(row, seatBots.map((b) => b.name))
    : "Press play or step forward: both bots bid blind on each order, then the bids are revealed.";
  return `${duelControls(replayMode)}
  <div class="legline">Leg ${leg.leg} of 2 — ${esc(seatBots[0].name)} holds Seat 1 (tie priority) ·
    order ${row ? row.n : 0} / 30 · duel: ${esc(log.bots[0].name)} <b>${log.totals[log.bots[0].id]}</b>
    vs ${esc(log.bots[1].name)} <b>${log.totals[log.bots[1].id]}</b>
    ${state.cursor >= 60 ? "· " + (winnerName ? "<b>" + esc(winnerName) + " wins the duel</b>" : "<b>Draw</b>") : ""}</div>
  <div class="versus">
    ${botPanel(seatBots[0], 0, row, "a")}
    <div class="ordercard"><div class="on">Delivery order</div>
      <div class="size">${order.size} units</div>
      <div class="ceil">ceiling <b>${order.ceiling}</b> pts</div>
      <div class="ceil">cost ${order.cost} · max profit ${order.ceiling - order.cost}</div>
      <div class="muted">valid bid: ${order.cost + 1}–${order.ceiling}, capacity permitting</div></div>
    ${botPanel(seatBots[1], 1, row, "b")}
  </div>
  <div class="why">${esc(why)}</div>
  <div class="strip">${strip}</div>
  <div class="transport">
    <button class="btn" id="backBtn">◀ Step back</button>
    <button class="btn primary" id="playBtn">${state.playing ? "Pause" : "▶ Play"}</button>
    <button class="btn" id="fwdBtn">Step forward ▶</button>
    <input type="range" id="scrub" min="0" max="60" value="${state.cursor}">
    <b>${state.cursor} / 60 orders</b>
  </div>`;
}

function stopPlay() {
  state.playing = false;
  if (state.timer) clearInterval(state.timer);
  state.timer = null;
}

function bindDuelStage() {
  bindDuelControls();
  $("#backBtn").onclick = () => { stopPlay(); state.cursor = Math.max(0, state.cursor - 1); render(); };
  $("#fwdBtn").onclick = () => { stopPlay(); state.cursor = Math.min(60, state.cursor + 1); render(); };
  $("#scrub").oninput = (e) => { stopPlay(); state.cursor = Number(e.target.value); render(); };
  $("#playBtn").onclick = () => {
    if (state.playing) { stopPlay(); render(); return; }
    if (state.cursor >= 60) state.cursor = 0;
    state.playing = true;
    state.timer = setInterval(() => {
      state.cursor += 1;
      if (state.cursor >= 60) stopPlay();
      render();
    }, 850);
    render();
  };
  document.querySelectorAll("[data-jump]").forEach((el) => {
    el.onclick = () => { stopPlay(); state.cursor = Number(el.dataset.jump); render(); };
  });
}

function leagueScreen() {
  const table = new Map(REFERENCE_BOTS.map((b) => [b.id,
    { bot: b, w: 0, d: 0, l: 0, pts: 0, score: 0, duels: 0 }]));
  const results = [];
  for (let i = 0; i < REFERENCE_BOTS.length; i++) {
    for (let j = i + 1; j < REFERENCE_BOTS.length; j++) {
      const a = REFERENCE_BOTS[i], b = REFERENCE_BOTS[j];
      const duel = runDuel(a, b, "league-" + a.id + "-vs-" + b.id);
      const ta = table.get(a.id), tb = table.get(b.id);
      ta.score += duel.totals[a.id]; tb.score += duel.totals[b.id];
      ta.duels += 1; tb.duels += 1;
      if (duel.winner === a.id) { ta.w += 1; tb.l += 1; ta.pts += 3; }
      else if (duel.winner === b.id) { tb.w += 1; ta.l += 1; tb.pts += 3; }
      else { ta.d += 1; tb.d += 1; ta.pts += 1; tb.pts += 1; }
      results.push(`${a.name} ${duel.totals[a.id]}–${duel.totals[b.id]} ${b.name}`);
    }
  }
  const ranked = [...table.values()].sort((x, y) => y.pts - x.pts || y.score - x.score);
  const rows = ranked.map((r, i) => `<tr${i === 0 ? ' class="leader"' : ""}>
    <td>${i + 1}. <b>${esc(r.bot.name)}</b> <span class="muted">${esc(r.bot.style)}</span></td>
    <td>${r.w}</td><td>${r.d}</td><td>${r.l}</td><td><b>${r.pts}</b></td>
    <td>${(r.score / r.duels).toFixed(1)}</td></tr>`).join("");
  return `<div class="panel"><h2>Leaderboard — round-robin, every pair, both seat orders</h2>
    <p class="muted">Each duel is the same 30 orders played twice with seats swapped.
    League points: 3 per win, 1 per draw. Seeds are fixed, so this table replays exactly.</p>
    <table><tr><th>Bot</th><th>W</th><th>D</th><th>L</th><th>League pts</th><th>Avg score / duel</th></tr>
    ${rows}</table>
    <p class="muted">${results.join(" · ")}</p></div>`;
}

function compareScreen() {
  const opponents = ["sprint", "marge", "ledger"].map(botById);
  const seeds = ["cmp-1", "cmp-2", "cmp-3"];
  const x = botById(state.compareX), y = botById(state.compareY);
  let xTotal = 0, yTotal = 0;
  const changed = [];
  const lines = [];
  for (const opp of opponents) {
    for (const seed of seeds) {
      const dx = runDuel(x, opp, seed);
      const dy = runDuel(y, opp, seed);
      xTotal += dx.totals[x.id]; yTotal += dy.totals[y.id];
      lines.push(`vs ${opp.name} (${seed}): ${x.name} ${dx.totals[x.id]} · ${y.name} ${dy.totals[y.id]}`);
      dx.legs.forEach((leg, li) => leg.rows.forEach((rx, ri) => {
        const ry = dy.legs[li].rows[ri];
        const norm = (r, me) => (r.winnerBot === null ? "nobody" : r.winnerBot === me ? "me" : "opp");
        if (norm(rx, x.id) !== norm(ry, y.id) || rx.profit !== ry.profit) {
          changed.push(`${seed} vs ${opp.name}, leg ${li + 1} order ${rx.n} ` +
            `(${rx.size}u, ceiling ${rx.ceiling}): ${x.name} → ${norm(rx, x.id)} (+${rx.profit}), ` +
            `${y.name} → ${norm(ry, y.id)} (+${ry.profit})`);
        }
      }));
    }
  }
  const diff = yTotal - xTotal;
  return `<div class="controls">
      <label>Version X<select id="cmpX">${botOptions(state.compareX)}</select></label>
      <label>Version Y<select id="cmpY">${botOptions(state.compareY)}</select></label>
      <span class="muted">Same three opponents, same seeds cmp-1…3 — identical tasks, only the bot changes.</span>
    </div>
    <div class="grid2">
      <div class="panel"><h2>${esc(x.name)} vs ${esc(y.name)}</h2>
        <table><tr><th></th><th>${esc(x.name)}</th><th>${esc(y.name)}</th></tr>
        <tr><td>Total score, 9 duels</td><td><b>${xTotal}</b></td><td><b>${yTotal}</b></td></tr>
        <tr><td>Difference (Y − X)</td><td colspan="2" class="${diff >= 0 ? "pos" : "neg"}">${diff >= 0 ? "+" : ""}${diff} points</td></tr></table>
        <p class="muted">${lines.join("<br>")}</p></div>
      <div class="panel"><h2>Orders where the result changed (${changed.length})</h2>
        <div class="changed">${changed.slice(0, 40).map((c) => `<div>${esc(c)}</div>`).join("") ||
          "<div>No order changed — the versions play identically on these seeds.</div>"}</div></div>
    </div>`;
}

function devScreen() {
  const botList = REFERENCE_BOTS.map((b) =>
    `<div><b>${esc(b.name)}</b> — ${esc(b.blurb)}</div>`).join("");
  return `<div class="grid2">
    <div class="panel"><h2>Developer — the bot interface</h2>
      <p>A bot is a JavaScript object with one function. It sees only the order,
      its own capacity, orders left, its own score and history — never the rival's bid.</p>
      <pre>export const myBot = {
  id: "my-bot", name: "My Bot",
  style: "What it tries to do",
  bid(state, rng) {
    // state.order {n, size, ceiling, cost}
    // state.capacityLeft, state.ordersLeft, state.score
    // return one integer bid, or null to pass.
    // Valid: cost &lt; bid &lt;= ceiling, capacity permitting.
    // rng is seeded from the duel seed: deterministic.
    return state.order.cost + 2;
  },
};</pre>
      <p class="muted">Add it to <code>REFERENCE_BOTS</code> in
      <code>game/js/reference-bots.js</code> and it joins the arena, the
      leaderboard and version comparison at once. Invalid bids count as a pass
      and the replay says why.</p>
      <h2>Built-in bots</h2>${botList}</div>
    <div class="panel"><h2>Duel log — export / import JSON</h2>
      <p>Current duel: seed <b>${esc(log.seed)}</b>, hash <b>${duelLogHash(log)}</b>.
      Export the full log, or paste one back to replay it move by move.</p>
      <p><button class="btn primary" id="exportBtn">Download duel log JSON</button>
      <button class="btn" id="copyBtn">Copy to box</button></p>
      <textarea id="logBox" placeholder="Paste a BotArena duel log JSON here…"></textarea>
      <p><button class="btn" id="importBtn">Import &amp; open in Replay</button>
      <span class="muted">${esc(state.importNote)}</span></p>
      <p class="muted">Import re-hashes the log: a changed bid, winner or tie-break
      changes the hash, so a doctored replay is visible at once.</p></div>
  </div>`;
}

function bindCompare() {
  $("#cmpX").onchange = (e) => { state.compareX = e.target.value; render(); };
  $("#cmpY").onchange = (e) => { state.compareY = e.target.value; render(); };
}

function bindDev() {
  $("#exportBtn").onclick = () => downloadDuelLog(log);
  $("#copyBtn").onclick = () => { $("#logBox").value = exportDuelLogJson(log); };
  $("#importBtn").onclick = () => {
    try {
      const { log: imported, hash, hashMatches } = importDuelLogJson($("#logBox").value);
      state.imported = imported;
      state.botA = imported.bots[0].id; state.botB = imported.bots[1].id;
      state.seed = imported.seed; state.cursor = 0;
      state.importNote = hashMatches ? "Hash verified: " + hash : "WARNING: hash mismatch (" + hash + ")";
      state.screen = "replay"; refreshLog(); render();
    } catch (err) {
      state.importNote = "Import failed: " + err.message; render();
    }
  };
}

function render() {
  refreshLog();
  document.querySelectorAll("#tabs button").forEach((b) =>
    b.classList.toggle("on", b.dataset.screen === state.screen));
  const el = $("#screen");
  if (state.screen === "arena") { el.innerHTML = duelStage(false); bindDuelStage(); }
  else if (state.screen === "replay") { el.innerHTML = duelStage(true); bindDuelStage(); }
  else if (state.screen === "league") { el.innerHTML = leagueScreen(); }
  else if (state.screen === "compare") { el.innerHTML = compareScreen(); bindCompare(); }
  else { el.innerHTML = devScreen(); bindDev(); }
}

document.querySelectorAll("#tabs button").forEach((b) => {
  b.onclick = () => { stopPlay(); state.screen = b.dataset.screen; render(); };
});

// Screenshot staging: ?shot=arena|replay|league|compare pins a real
// screen of the running app (fixed seed, fixed cursor) for captures.
const shot = new URLSearchParams(location.search).get("shot");
if (shot === "replay") { state.screen = "replay"; state.cursor = 44; }
else if (shot === "league") state.screen = "league";
else if (shot === "compare") state.screen = "compare";
else if (shot === "dev") state.screen = "dev";
render();
