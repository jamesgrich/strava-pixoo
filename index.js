import fs from "fs";
import fetch from "node-fetch";
import { createCanvas, registerFont } from "canvas";
import "dotenv/config";

registerFont("/usr/share/fonts/truetype/noto/NotoSans-Bold.ttf", { family: "Noto", weight: "700" });

// ── Config ────────────────────────────────────────────────────────────────────
const PIXOO_IP      = process.env.PIXOO_IP      || "192.168.0.72";
const CLIENT_ID     = process.env.STRAVA_CLIENT_ID;
const CLIENT_SECRET = process.env.STRAVA_CLIENT_SECRET;
const TOKEN_FILE    = process.env.TOKEN_FILE     || "../pixoo-dashboard/strava_token.json";
const SIZE          = 64;   // 64×64 pixels
const POLL_MS       = 300_000; // 5 min = 288 calls/day, well under Strava's 1000/day limit
const RESEND_MS     = POLL_MS; // re-send only on data refresh
const FRAME_MS      = 4000;
const STATE_FILE    = "./kudos_state.json";
const WEEK_GOAL_KM  = 50;  // fallback if profile API unavailable

// ── Colours ───────────────────────────────────────────────────────────────────
const C = {
  bg:      "#121212",
  teal:    "#00695C",
  tealLt:  "#80CBC4",
  cyan:    "#26C6DA",
  orange:  "#FF9800",
  ornLt:   "#FFCC80",
  green:   "#00E676",
  greenDk: "#1B5E20",
  red:     "#FF5252",
  redLt:   "#FF8A80",
  white:   "#FFFFFF",
  grey:    "#616161",
  div:     "#2C2C2C",
  rBg:     "#0A1628",
  rLn:     "#26C6DA",
  rS:      "#00E676",
  rE:      "#FF5252",
};

// ── 3×5 pixel font ────────────────────────────────────────────────────────────
// Glyph = 5 rows × N cols.  At scale S: char is N*S px wide, 5*S px tall.
// Gap of 1px (×S) between chars.  'M'-shape 'm' to distinguish from 'n'.
const PF = {
  "0":[[1,1,1],[1,0,1],[1,0,1],[1,0,1],[1,1,1]],
  "1":[[0,1,0],[1,1,0],[0,1,0],[0,1,0],[1,1,1]],
  "2":[[1,1,1],[0,0,1],[0,1,1],[1,0,0],[1,1,1]],
  "3":[[1,1,1],[0,0,1],[0,1,1],[0,0,1],[1,1,1]],
  "4":[[1,0,1],[1,0,1],[1,1,1],[0,0,1],[0,0,1]],
  "5":[[1,1,1],[1,0,0],[1,1,1],[0,0,1],[1,1,1]],
  "6":[[1,1,1],[1,0,0],[1,1,1],[1,0,1],[1,1,1]],
  "7":[[1,1,1],[0,0,1],[0,1,0],[0,1,0],[0,1,0]],
  "8":[[1,1,1],[1,0,1],[1,1,1],[1,0,1],[1,1,1]],
  "9":[[1,1,1],[1,0,1],[1,1,1],[0,0,1],[0,1,1]],
  ".":[[0],[0],[0],[0],[1]],           // 1 col
  ":":[[0],[1],[0],[1],[0]],           // 1 col
  "/":[[0,0,1],[0,1,0],[0,1,0],[1,0,0],[1,0,0]], // 3 cols
  // 'M' = 5-wide outer pillars with V-notch centre
  "m":[[1,0,0,0,1],[1,1,0,1,1],[1,0,1,0,1],[1,0,0,0,1],[1,0,0,0,1]],
  "k":[[1,0,1],[1,1,0],[1,0,0],[1,1,0],[1,0,1]],
  "h":[[1,0,1],[1,0,1],[1,1,1],[1,0,1],[1,0,1]],
  "+":[[0,1,0],[1,1,1],[0,1,0],[0,0,0],[0,0,0]],
  "-":[[0,0,0],[0,0,0],[1,1,1],[0,0,0],[0,0,0]],
  // letters — full set for month abbreviations + units
  "i":[[1,1,1],[0,1,0],[0,1,0],[0,1,0],[1,1,1]],
  "q":[[0,1,0],[1,0,1],[1,0,1],[1,0,1],[0,1,1]],
  "w":[[1,0,0,0,1],[1,0,0,0,1],[1,0,1,0,1],[1,1,0,1,1],[1,0,0,0,1]],
  "x":[[1,0,1],[0,1,0],[0,1,0],[0,1,0],[1,0,1]],
  "z":[[1,1,1],[0,0,1],[0,1,0],[1,0,0],[1,1,1]],
  "a":[[0,1,0],[1,0,1],[1,1,1],[1,0,1],[1,0,1]],
  "b":[[1,1,0],[1,0,1],[1,1,0],[1,0,1],[1,1,0]],
  "c":[[0,1,1],[1,0,0],[1,0,0],[1,0,0],[0,1,1]],
  "d":[[1,1,0],[1,0,1],[1,0,1],[1,0,1],[1,1,0]],
  "e":[[1,1,1],[1,0,0],[1,1,0],[1,0,0],[1,1,1]],
  "f":[[1,1,1],[1,0,0],[1,1,0],[1,0,0],[1,0,0]],
  "g":[[0,1,1],[1,0,0],[1,0,1],[1,0,1],[0,1,1]],
  "j":[[0,0,1],[0,0,1],[0,0,1],[1,0,1],[0,1,0]],
  "l":[[1,0],[1,0],[1,0],[1,0],[1,1]],
  "n":[[1,0,1],[1,1,1],[1,0,1],[1,0,1],[1,0,1]],
  "o":[[0,1,0],[1,0,1],[1,0,1],[1,0,1],[0,1,0]],
  "p":[[1,1,0],[1,0,1],[1,1,0],[1,0,0],[1,0,0]],
  "r":[[1,1,0],[1,0,1],[1,1,0],[1,1,0],[1,0,1]],
  "s":[[0,1,1],[1,0,0],[0,1,0],[0,0,1],[1,1,0]],
  "t":[[1,1,1],[0,1,0],[0,1,0],[0,1,0],[0,1,1]],
  "u":[[1,0,1],[1,0,1],[1,0,1],[1,0,1],[0,1,1]],
  "v":[[1,0,1],[1,0,1],[1,0,1],[0,1,0],[0,1,0]],
  "y":[[1,0,1],[1,0,1],[0,1,0],[0,1,0],[0,1,0]],
  " ":[[0],[0],[0],[0],[0]],           // 1 col space
};

// pfCharW: rendered width of one char including trailing gap (px at scale S)
const pfCharW = (ch, S) => ((PF[ch]?.[0]?.length ?? 1) + 1) * S;
// pfWidth: total rendered width of a string (no trailing gap on last char)
const pfWidth = (str, S) => [...str].reduce((w, c) => w + pfCharW(c, S), 0) - S;
// pfDraw: draw string top-left at (x,y) with given colour and scale
function pfDraw(ctx, str, x, y, col, S) {
  ctx.fillStyle = col;
  let cx = x;
  for (const ch of str) {
    const g = PF[ch];
    if (g) for (let r = 0; r < g.length; r++)
      for (let c = 0; c < g[r].length; c++)
        if (g[r][c]) ctx.fillRect(cx + c * S, y + r * S, S, S);
    cx += pfCharW(ch, S);
  }
}
// pfCenter: draw string horizontally centred in SIZE
const pfCenter = (ctx, str, y, col, S) =>
  pfDraw(ctx, str, Math.round((SIZE - pfWidth(str, S)) / 2), y, col, S);
// pfWrap: split string into lines that fit within maxW at scale S (unknown chars → space)
function pfWrap(str, maxW, S) {
  const safe = str.toLowerCase().split("").map(c => PF[c] ? c : " ").join("").replace(/  +/g, " ").trim();
  const words = safe.split(" ");
  const lines = []; let line = "";
  for (const word of words) {
    const test = line ? line + " " + word : word;
    if (pfWidth(test, S) <= maxW) { line = test; }
    else { if (line) lines.push(line); line = word; }
  }
  if (line) lines.push(line);
  return lines;
}

// ── Pixel icons (1:1) ─────────────────────────────────────────────────────────
const RUNNER = [[0,0,1,1,0,0],[0,0,1,1,0,0],[0,1,1,1,1,0],[1,0,1,0,0,0],[0,1,1,0,1,0],[0,0,1,0,1,0],[0,1,0,0,0,1]]; // 7×6
const HEART  = [[0,1,0,1,0],[1,1,1,1,1],[1,1,1,1,1],[0,1,1,1,0],[0,0,1,0,0]]; // 5×5
const ELEV   = [[0,0,1,0,0],[0,1,1,1,0],[1,0,1,0,1],[0,0,1,0,0],[0,0,1,0,0]]; // 5×5 up-chevron
const CLOCK  = [[0,1,1,1,0],[1,0,0,0,1],[1,0,1,1,1],[1,0,0,0,1],[0,1,1,1,0]]; // 5×5 clock face with hand at 3
const FLAG   = [[0,1,1,1,1],[0,1,0,0,1],[0,1,1,1,1],[0,1,0,0,0],[0,1,0,0,0]]; // 5×5 flag on pole

function ico(ctx, px, x, y, col) {
  ctx.fillStyle = col;
  for (let r = 0; r < px.length; r++)
    for (let c = 0; c < px[r].length; c++)
      if (px[r][c]) ctx.fillRect(x + c, y + r, 1, 1);
}

// ── Canvas helpers ────────────────────────────────────────────────────────────
function mk() {
  const cv = createCanvas(SIZE, SIZE);
  const cx = cv.getContext("2d");
  cx.antialias = "none";
  cx.fillStyle = C.bg; cx.fillRect(0, 0, SIZE, SIZE);
  return { cv, cx };
}
function toData(cv) {
  const cx = cv.getContext("2d");
  const { data } = cx.getImageData(0, 0, SIZE, SIZE);
  const buf = Buffer.alloc(SIZE * SIZE * 3);
  for (let i = 0; i < SIZE * SIZE; i++) {
    buf[i*3]=data[i*4]; buf[i*3+1]=data[i*4+1]; buf[i*3+2]=data[i*4+2];
  }
  return buf.toString("base64");
}
async function send(frames, ms = FRAME_MS) {
  const s = loadState(); s.picId = (s.picId ?? 5600) % 9999 + 1; saveState(s);
  const id = s.picId;
  for (let i = 0; i < frames.length; i++) {
    await fetch(`http://${PIXOO_IP}/post`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ Command:"Draw/SendHttpGif", PicNum:frames.length,
        PicWidth:SIZE, PicOffset:i, PicID:id, PicSpeed:ms, PicData:frames[i] }),
    });
  }
}

// ── Helpers ───────────────────────────────────────────────────────────────────
function fmtPace(distM, sec) {
  if (!distM || !sec) return "--:--";
  const s = sec / (distM / 1000);
  return `${Math.floor(s/60)}:${String(Math.floor(s%60)).padStart(2,"0")}`;
}
function fmtDate(iso) {
  return new Date(iso).toLocaleDateString("en-GB", { day:"numeric", month:"short" });
}
const MONTHS = ["jan","feb","mar","apr","may","jun","jul","aug","sep","oct","nov","dec"];
function fmtDatePx(iso) {
  const d = new Date(iso);
  return `${d.getDate()} ${MONTHS[d.getMonth()]}`;
}
function fmtDuration(sec) {
  const h = Math.floor(sec / 3600);
  const m = Math.floor((sec % 3600) / 60), s = sec % 60;
  if (h > 0) return `${h}:${String(m).padStart(2,'0')}:${String(s).padStart(2,'0')}`;
  return `${m}:${String(s).padStart(2,'0')}`;
}
// Weekly total time — compact: "1h32" or "45m"
function fmtWeeklyTime(sec) {
  const h = Math.floor(sec / 3600), m = Math.floor((sec % 3600) / 60);
  return h > 0 ? `${h}h${String(m).padStart(2,'0')}` : `${m}m`;
}
function mondayStart() {
  const d = new Date();
  const day = d.getDay() === 0 ? 6 : d.getDay() - 1; // Mon=0
  d.setDate(d.getDate() - day); d.setHours(0,0,0,0); return d;
}

// ── Polyline decoder ──────────────────────────────────────────────────────────
function decodePoly(enc) {
  const pts=[]; let i=0,la=0,ln=0;
  while (i < enc.length) {
    let b,sh=0,r=0;
    do{b=enc.charCodeAt(i++)-63;r|=(b&0x1f)<<sh;sh+=5;}while(b>=0x20);
    la+=(r&1)?~(r>>1):(r>>1); sh=0;r=0;
    do{b=enc.charCodeAt(i++)-63;r|=(b&0x1f)<<sh;sh+=5;}while(b>=0x20);
    ln+=(r&1)?~(r>>1):(r>>1);
    pts.push([la/1e5,ln/1e5]);
  }
  return pts;
}
function drawRoute(cx, poly, rx, ry, rw, rh) {
  cx.fillStyle=C.rBg; cx.fillRect(rx,ry,rw,rh);
  cx.fillStyle="#0E1E30";
  for(let y=ry+8;y<ry+rh;y+=8) cx.fillRect(rx,y,rw,1);
  for(let x=rx+8;x<rx+rw;x+=8) cx.fillRect(x,ry,1,rh);
  if(!poly||poly.length<2) return;
  const pts=decodePoly(poly); if(pts.length<2) return;
  let mla=Infinity,xla=-Infinity,mln=Infinity,xln=-Infinity;
  for(const[la,ln]of pts){if(la<mla)mla=la;if(la>xla)xla=la;if(ln<mln)mln=ln;if(ln>xln)xln=ln;}
  const pad=4,pw=rw-pad*2,ph=rh-pad*2,laR=xla-mla||1e-6,lnR=xln-mln||1e-6;
  // Partial cos(lat) correction — 65% of full geographic correction
  const cosLat=Math.cos(((mla+xla)/2)*Math.PI/180);
  const hFactor=1-(1-cosLat)*0.65;
  const lnRC=lnR*hFactor;
  const sc=Math.min(pw/lnRC,ph/laR),rwd=lnRC*sc,rhd=laR*sc;
  const ox=rx+pad+(pw-rwd)/2, oy=ry+pad+(ph-rhd)/2;
  const xy=([la,ln])=>[Math.round(ox+(ln-mln)*hFactor*sc),Math.round(oy+rhd-(la-mla)*sc)];
  const[s0,s1]=xy(pts[0]);
  const[e0,e1]=xy(pts[pts.length-1]);
  const isLoop=Math.abs(e0-s0)<=32&&Math.abs(e1-s1)<=32;
  // Shadow
  cx.strokeStyle="#0A3A50"; cx.lineWidth=2; cx.beginPath(); cx.moveTo(s0+1,s1+1);
  for(let j=1;j<pts.length;j++){const[p,q]=xy(pts[j]);cx.lineTo(p+1,q+1);}
  if(isLoop) cx.lineTo(s0+1,s1+1);
  cx.stroke();
  // Main route line
  cx.strokeStyle=C.rLn; cx.lineWidth=1; cx.beginPath(); cx.moveTo(s0,s1);
  for(let j=1;j<pts.length;j++){const[p,q]=xy(pts[j]);cx.lineTo(p,q);}
  if(isLoop) cx.lineTo(s0,s1);
  cx.stroke();
  const[ax,ay]=xy(pts[0]); cx.fillStyle=C.rS; cx.fillRect(ax-1,ay-1,3,3);
  const[bx,by]=xy(pts[pts.length-1]); cx.fillStyle=C.rE; cx.fillRect(bx-1,by-1,3,3);
}

// ── FRAME 0 — Route map ───────────────────────────────────────────────────────
function frameRoute(run, step = 0) {
  const { cv, cx } = mk();

  // ── Name header (y=0-11) — pixel font + emoji as coloured block, scrolls if wide ──
  cx.fillStyle = "#0A1628"; cx.fillRect(0, 0, SIZE, 12);
  if (run?.name) {
    const maxW = SIZE - 4;
    // Build list of {ch, w} — known PF chars use pixel font, others (emoji etc) become a 5px block
    const chars = [...run.name.toLowerCase()];
    const items = chars.map(ch => PF[ch] ? { ch, w: pfCharW(ch, 1), emoji: false }
                                         : { ch, w: 6, emoji: true });
    const totalW = items.reduce((s, i) => s + i.w, 0) - 1;
    const scroll = totalW <= maxW ? 0 : Math.round(step * (totalW - maxW) / 7);
    let x = totalW <= maxW ? Math.round((SIZE - totalW) / 2) : 2 - scroll;
    // Clip to header area when scrolling
    if (totalW > maxW) { cx.save(); cx.beginPath(); cx.rect(2, 0, maxW, 12); cx.clip(); }
    for (const { ch, w, emoji } of items) {
      if (!emoji) pfDraw(cx, ch, x, 4, C.white, 1);
      else { cx.fillStyle = C.orange; cx.fillRect(x, 4, 5, 5); }
      x += w;
    }
    if (totalW > maxW) cx.restore();
  }
  cx.fillStyle = C.rLn; cx.fillRect(0, 11, SIZE, 1);

  // ── Map (y=12-52, 41px) ──
  drawRoute(cx, run?.map?.summary_polyline, 0, 12, SIZE, 41);

  // ── Stats strip (y=53-63) ──
  cx.fillStyle = C.rBg; cx.fillRect(0, 53, SIZE, 11);
  cx.fillStyle = C.rLn; cx.fillRect(0, 53, SIZE, 1);
  if (run) {
    const distStr = (run.distance/1000).toFixed(2) + "km";
    const paceStr = fmtPace(run.distance, run.moving_time) + "/km";
    pfDraw(cx, distStr, 2, 56, C.orange, 1);
    const pw = pfWidth(paceStr, 1);
    pfDraw(cx, paceStr, SIZE - 2 - pw, 56, C.white, 1);
  }
  return toData(cv);
}

// ── FRAME 1 — Last Run ────────────────────────────────────────────────────────
// Row layout:
//  0-11   header (teal bar + runner icon)
//  13-22  distance  scale 2, orange
//  25-34  pace      scale 2, white
//  37-46  duration  scale 2, grey (CLOCK icon + "mm:ss")
//  49-53  elev (left) + HR (right), scale 1
//  55     divider
//  57-61  date (left, scale 1) + kudos heart+count (right, scale 1)
function frameRun(run, streak = 0) {
  const { cv, cx } = mk();
  if (!run) { pfCenter(cx, "no.run", 27, C.grey, 2); return toData(cv); }

  // ── Header ──
  cx.fillStyle = C.teal; cx.fillRect(0, 0, SIZE, 12);
  pfCenter(cx, "last run", 3, C.tealLt, 1);
  cx.fillStyle = C.tealLt; cx.fillRect(0, 11, SIZE, 1);

  // ── Distance (y=13) ──
  pfCenter(cx, (run.distance/1000).toFixed(2) + "km", 13, C.orange, 2);

  // ── Pace (y=24) ──
  pfCenter(cx, fmtPace(run.distance, run.moving_time) + "/km", 24, C.white, 2);

  // ── Duration (y=35) ──
  if (run.moving_time) {
    pfCenter(cx, fmtDuration(run.moving_time), 35, C.grey, 2);
  }

  // ── Elev (left) + HR (right), scale 1 (y=48) ──
  const elevN = Math.round(run.total_elevation_gain || 0);
  const elevStr = elevN > 0 ? "+" + elevN : "";
  const hrNum = run.average_heartrate ? String(Math.round(run.average_heartrate)) : "";
  if (elevStr) { ico(cx, ELEV, 1, 48, C.cyan); pfDraw(cx, elevStr, 7, 48, C.cyan, 1); }
  if (hrNum) {
    const hw = pfWidth(hrNum, 1);
    const hrX = SIZE - 2 - hw;
    pfDraw(cx, hrNum, hrX, 48, C.redLt, 1);
    ico(cx, HEART, hrX - 7, 48, C.red);
  }

  // ── Divider (y=55) ──
  cx.fillStyle = C.div; cx.fillRect(0, 55, SIZE, 1);

  // ── Footer: date left + kudos right, scale 1 (y=57) ──
  const dateStr = fmtDatePx(run.start_date_local || run.start_date);
  pfDraw(cx, dateStr, 2, 57, C.grey, 1);
  const kudos = run.kudos_count || 0;
  if (kudos > 0) {
    const kStr = String(kudos);
    const kw = pfWidth(kStr, 1);
    const kx = SIZE - 2 - kw;
    pfDraw(cx, kStr, kx, 57, C.orange, 1);
    ico(cx, HEART, kx - 7, 57, C.ornLt);
  } else if (streak > 1) {
    const sStr = String(streak);
    const sw = pfWidth(sStr, 1);
    const sx = SIZE - 2 - sw;
    pfDraw(cx, sStr, sx, 57, C.ornLt, 1);
    ico(cx, RUNNER, sx - 8, 56, C.ornLt);
  }

  return toData(cv);
}

// ── FRAME 2 — This Week (Mon–Sun) ─────────────────────────────────────────────
// Layout:
//  0-11   header "this week" (green)
//  13-22  weekly km scale 2
//  24-27  progress bar
//  29     divider
//  31-36  avg pace (left: runner+pace) | total time (right: clock+time) scale 1
//  37     divider
//  39-45  runs (left) | kudos (centre) | elev (right) scale 1
//  47-51  day dots Mon–Sun
//  53-57  streak scale 1
function frameWeek(weeklyKm, weeklyRuns, weeklyElev, weekGoalKm, streak, weeklyKudos, weekRunDays, weeklyTime, step) {
  const { cv, cx } = mk();

  // ── Header ──
  cx.fillStyle = C.greenDk; cx.fillRect(0, 0, SIZE, 12);
  pfCenter(cx, "this week", 3, C.green, 1);
  cx.fillStyle = C.green; cx.fillRect(0, 11, SIZE, 1);

  // ── Weekly km ──
  pfCenter(cx, weeklyKm.toFixed(1) + "km", 13, C.green, 2);

  // ── Progress bar ──
  const fill = Math.min(1, weeklyKm / weekGoalKm);
  cx.fillStyle = "#1A3A1A"; cx.fillRect(4, 25, SIZE-8, 2);
  cx.fillStyle = C.green;   cx.fillRect(4, 25, Math.round((SIZE-8)*fill), 2);

  // ── Avg pace (left) + total time (right), scale 1 (y=33) — always shown ──
  const paceStr = weeklyKm > 0 && weeklyTime > 0 ? fmtPace(weeklyKm * 1000, weeklyTime) : "--:--";
  const timeStr = weeklyTime > 0 ? fmtWeeklyTime(weeklyTime) : "-";
  const paceCol = weeklyKm > 0 ? C.green : C.grey;
  ico(cx, RUNNER, 1, 33, paceCol);
  pfDraw(cx, paceStr, 9, 34, paceCol, 1);
  const tw = pfWidth(timeStr, 1);
  ico(cx, CLOCK, SIZE - 2 - tw - 7, 34, C.grey);
  pfDraw(cx, timeStr, SIZE - 2 - tw, 34, C.grey, 1);

  // ── Runs (left) + kudos (centre) + elev (right), scale 1 (y=43) ──
  ico(cx, RUNNER, 1, 43, C.orange);
  pfDraw(cx, String(weeklyRuns), 9, 44, C.orange, 1);
  if (weeklyKudos > 0) {
    const kStr = String(weeklyKudos);
    const kw = pfWidth(kStr, 1);
    const kx = Math.round((SIZE - (5 + 2 + kw)) / 2);
    ico(cx, HEART, kx, 44, C.ornLt);
    pfDraw(cx, kStr, kx + 7, 44, C.orange, 1);
  }
  const elevStr = "+" + (weeklyElev > 0 ? String(Math.round(weeklyElev)) : "0") + "m";
  const ew = pfWidth(elevStr, 1);
  pfDraw(cx, elevStr, SIZE - 2 - ew, 44, C.cyan, 1);

  // ── Bottom: streak (static) or runner animation (y=53) ──
  if (step !== undefined) {
    cx.fillStyle = C.div; cx.fillRect(0, 62, SIZE, 1);
    const rx = Math.round((step / 7) * (SIZE + 12)) - 6;
    ico(cx, RUNNER, rx, 55, C.ornLt);
  } else if (streak > 0) {
    const sStr = String(streak) + "d";
    const sw = pfWidth(sStr, 1);
    const grpW = 6 + 2 + sw;
    const grpX = Math.round((SIZE - grpW) / 2);
    ico(cx, RUNNER, grpX, 53, C.ornLt);
    pfDraw(cx, sStr, grpX + 8, 54, C.ornLt, 1);
  }

  return toData(cv);
}

// ── FRAME 3 — Next Race ───────────────────────────────────────────────────────
// Layout: red header + flag | name (2 lines) | date | countdown | location
function frameRace(race) {
  const { cv, cx } = mk();
  if (!race) { pfCenter(cx, "no race", 27, C.grey, 2); return toData(cv); }

  // ── Header ──
  cx.fillStyle = "#7B0000"; cx.fillRect(0, 0, SIZE, 12);
  pfCenter(cx, "next race", 3, "#FFCDD2", 1);
  cx.fillStyle = "#EF5350"; cx.fillRect(0, 11, SIZE, 1);

  // ── Race name (up to 2 lines, scale 1) ──
  const lines = pfWrap(race.name, SIZE - 4, 1);
  pfCenter(cx, lines[0] || "", 14, C.white, 1);
  if (lines[1]) pfCenter(cx, lines[1], 21, C.grey, 1);

  // ── Date ──
  const raceDate = new Date(race.date + "T00:00:00");
  pfCenter(cx, `${raceDate.getDate()} ${MONTHS[raceDate.getMonth()]}`, 30, C.white, 2);

  // ── Countdown (CLOCK icon + "25 days") ──
  const today = new Date(); today.setHours(0,0,0,0);
  const days = Math.round((raceDate - today) / 86400000);
  const countStr = days === 0 ? "today" : days === 1 ? "1 day" : days < 100 ? `${days} days` : `${days}d`;
  const cw = pfWidth(countStr, 2);
  pfCenter(cx, countStr, 43, C.ornLt, 2);

  // ── Location (scale 1, grey) ──
  if (race.location) {
    const locLines = pfWrap(race.location, SIZE - 4, 1);
    pfCenter(cx, locLines[0], 56, C.grey, 1);
  }

  return toData(cv);
}

// ── Kudos animation ───────────────────────────────────────────────────────────
function kudosAnim(runKudos, kudoerName = "") {
  const COLS = [C.red, C.orange, "#FFEB3B", C.green, C.cyan, "#CE93D8"];
  function rng(seed) { let s=seed; return ()=>{ s=(s*1664525+1013904223)>>>0; return s/0xffffffff; }; }
  return Array.from({length:14},(_,f)=>{
    const {cv,cx}=mk(), r=rng(f*7919);
    cx.fillStyle=`rgb(${f%2?18:0},0,0)`; cx.fillRect(0,0,SIZE,SIZE);
    if(f<5){cx.strokeStyle=COLS[f%COLS.length];cx.lineWidth=1;cx.beginPath();cx.arc(SIZE/2,SIZE/2,f*8+2,0,Math.PI*2);cx.stroke();}
    for(let h=0;h<Math.min(f+1,8);h++)
      ico(cx,HEART,Math.round(r()*(SIZE-7)),Math.round(r()*(SIZE-6)),COLS[(h+f)%COLS.length]);
    pfCenter(cx, "+kudos", 8, COLS[f%COLS.length], 2);
    pfCenter(cx, String(runKudos), 22, C.white, 4);
    if(kudoerName) pfCenter(cx, kudoerName.toLowerCase(), 46, C.white, 1);
    return toData(cv);
  });
}

// ── Strava + profile ──────────────────────────────────────────────────────────
async function refreshToken() {
  const tok = JSON.parse(fs.readFileSync(TOKEN_FILE));
  if (Date.now()/1000 < tok.expires_at-60) return tok;
  console.log("Refreshing token...");
  const r = await fetch("https://www.strava.com/oauth/token",{
    method:"POST", headers:{"Content-Type":"application/json"},
    body:JSON.stringify({client_id:CLIENT_ID,client_secret:CLIENT_SECRET,
      grant_type:"refresh_token",refresh_token:tok.refresh_token}),
  });
  const f=await r.json(); const m={...tok,...f};
  fs.writeFileSync(TOKEN_FILE,JSON.stringify(m,null,2)); return m;
}

async function fetchProfile() {
  try {
    const r = await fetch("http://localhost:3001/api/profile");
    if (!r.ok) return WEEK_GOAL_KM;
    const p = await r.json();
    return p.weekly_goal_km || WEEK_GOAL_KM;
  } catch { return WEEK_GOAL_KM; }
}

async function fetchNextRace() {
  try {
    const r = await fetch("http://localhost:3001/api/races");
    if (!r.ok) return null;
    const races = await r.json();
    const today = new Date(); today.setHours(0,0,0,0);
    return races
      .filter(race => new Date(race.date + "T00:00:00") >= today)
      .sort((a, b) => new Date(a.date) - new Date(b.date))[0] || null;
  } catch { return null; }
}

async function fetchKudoers(activityId) {
  try {
    const tok = await refreshToken();
    const r = await fetch(`https://www.strava.com/api/v3/activities/${activityId}/kudos?per_page=200`,
      { headers: { Authorization: `Bearer ${tok.access_token}` } });
    if (!r.ok) return [];
    return await r.json();
  } catch { return []; }
}

const RUN_TYPES = new Set(["Run","TrailRun","VirtualRun","Treadmill"]);

async function fetchData() {
  const tok = await refreshToken();
  const r = await fetch("https://www.strava.com/api/v3/athlete/activities?per_page=50",
    {headers:{Authorization:`Bearer ${tok.access_token}`}});
  if(!r.ok) {
    const usage = r.headers.get('x-ratelimit-usage') || '?';
    const limit = r.headers.get('x-ratelimit-limit') || '?';
    const reset = r.headers.get('x-ratelimit-reset') || '?';
    throw new Error(`Strava ${r.status} (usage ${usage}/${limit}, reset ${reset})`);
  }
  const acts=await r.json();
  const wStart=mondayStart();
  let weeklyKm=0,weeklyKudos=0,weeklyRuns=0,weeklyElev=0,weeklyTime=0,lastRun=null;
  const runDates=new Set();
  const weekRunDays=new Set();
  const dayKey=d=>`${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`;
  for(const a of acts){
    if(!RUN_TYPES.has(a.sport_type)) continue;
    if(!lastRun) lastRun=a;
    const d=new Date(a.start_date_local||a.start_date);
    runDates.add(dayKey(d));
    if(new Date(a.start_date)>=wStart){
      weeklyKm+=a.distance/1000;
      weeklyKudos+=a.kudos_count;
      weeklyRuns++;
      weeklyElev+=(a.total_elevation_gain||0);
      weeklyTime+=(a.moving_time||0);
      weekRunDays.add((d.getDay()+6)%7); // Mon=0, Sun=6
    }
  }
  // Streak: count consecutive days back from today (or yesterday if no run today yet)
  const today=new Date(); today.setHours(0,0,0,0);
  let checkFrom=new Date(today);
  if(!runDates.has(dayKey(today))) checkFrom=new Date(today.getTime()-86400000);
  let streak=0;
  for(let i=0;i<100;i++){
    const d=new Date(checkFrom.getTime()-i*86400000);
    if(runDates.has(dayKey(d))) streak++; else break;
  }
  return {lastRun,weeklyKm:Math.round(weeklyKm*10)/10,weeklyKudos,weeklyRuns,weeklyElev:Math.round(weeklyElev),weeklyTime,streak,weekRunDays};
}

// ── State ─────────────────────────────────────────────────────────────────────
function loadState(){try{return JSON.parse(fs.readFileSync(STATE_FILE));}catch{return{id:null,kudos:0,picId:5600};}}
function saveState(s){fs.writeFileSync(STATE_FILE,JSON.stringify(s,null,2));}

// ── Channel watchdog — forces Channel 0 every 10s ─────────────────────────────
function startChannelWatchdog() {
  setInterval(async () => {
    try {
      const r = await fetch(`http://${PIXOO_IP}/post`, {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ Command: "Channel/GetIndex" }),
      });
      const j = await r.json();
      if (j.SelectIndex !== 0) {
        console.log(`⚠️  Channel was ${j.SelectIndex}, forcing back to 0`);
        await fetch(`http://${PIXOO_IP}/post`, {
          method: "POST", headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ Command: "Channel/SetIndex", SelectIndex: 0 }),
        });
      }
    } catch {}
  }, 60_000);
}

// ── Main ──────────────────────────────────────────────────────────────────────
const LOCK_FILE = "./pixoo.lock";
function acquireLock() {
  try {
    const existing = parseInt(fs.readFileSync(LOCK_FILE, "utf8"));
    if (!isNaN(existing)) {
      try { process.kill(existing, 0); console.log(`Killing stale instance ${existing}`); process.kill(existing); } catch {}
    }
  } catch {}
  fs.writeFileSync(LOCK_FILE, String(process.pid));
  process.on("exit", () => { try { fs.unlinkSync(LOCK_FILE); } catch {} });
}
async function main() {
  acquireLock();
  console.log(`🏃 Strava Pixoo  •  ${PIXOO_IP}  •  poll ${POLL_MS/1000}s`);
  // Reset GIF ID and state on every startup so PicID always starts fresh
  await fetch(`http://${PIXOO_IP}/post`, { method:"POST", headers:{"Content-Type":"application/json"},
    body: JSON.stringify({ Command:"Draw/ResetHttpGifId" }) }).catch(()=>{});
  const s = loadState(); s.picId = 0; saveState(s);
  startChannelWatchdog();
  let state=loadState(), first=true, currentFrames=null, frameMs=500;
  let lastFetch=0, lastSendSig="";

  async function fetchAndBuild() {
    const [weekGoalKm, nextRace]=await Promise.all([fetchProfile(), fetchNextRace()]);
    const {lastRun,weeklyKm,weeklyKudos,weeklyRuns,weeklyElev,weeklyTime,streak,weekRunDays}=await fetchData();
    const runId=lastRun?.id??null, runKudos=lastRun?.kudos_count??0;
    if(!first && runId===state.id && runKudos>state.kudos){
      console.log(`💗 +${runKudos-state.kudos} kudos → ${weeklyKudos} this week`);
      const kudoers = await fetchKudoers(runId);
      const kudoerName = kudoers.length ? kudoers[0].firstname : "";
      await send(kudosAnim(runKudos, kudoerName), 140);
      // Pre-send normal frames just before animation ends for seamless transition
      await new Promise(r=>setTimeout(r, 14*140 - 400));
    }
    state={...loadState(),id:runId,kudos:runKudos}; saveState(state);
    const STEPS = 8;
    frameMs = Math.round(FRAME_MS / STEPS);
    const wArgs = [weeklyKm,weeklyRuns,weeklyElev,weekGoalKm,streak,weeklyKudos,weekRunDays,weeklyTime];
    const fRun = frameRun(lastRun,streak), fRace = frameRace(nextRace);
    currentFrames = [
      ...Array.from({length:STEPS}, (_,i) => frameRoute(lastRun, i)),
      ...Array(STEPS).fill(fRun),
      ...Array.from({length:STEPS}, (_,i) => frameWeek(...wArgs, i)),
      ...Array(STEPS).fill(fRace),
    ];
    // Signature of key data — only re-send frames if something actually changed
    const sig = `${runId}|${runKudos}|${weeklyKm}|${weeklyRuns}|${nextRace?.date}`;
    const changed = sig !== lastSendSig;
    lastSendSig = sig;
    console.log(`${changed?"✅ ":"⏭  "}${lastRun?(lastRun.distance/1000).toFixed(2)+"km":"—"} | ${fmtPace(lastRun?.distance,lastRun?.moving_time)}/km | week ${weeklyKm}km | streak ${streak}`);
    first=false;
    lastFetch=Date.now();
    return changed;
  }

  while(true){
    try{
      const changed = await fetchAndBuild();
      if(changed || !currentFrames) await send(currentFrames, frameMs);
    }catch(e){console.error("Error:",e.message);}
    await new Promise(r=>setTimeout(r,POLL_MS));
  }
}
main();
