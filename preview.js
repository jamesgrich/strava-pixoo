import fs from "fs";
import { createCanvas, registerFont } from "canvas";

registerFont("/usr/share/fonts/truetype/noto/NotoSans-Bold.ttf", { family: "Noto", weight: "700" });

const SIZE = 64;
const ZOOM = 8;

const C = {
  bg:"#121212",teal:"#00695C",tealLt:"#80CBC4",cyan:"#26C6DA",orange:"#FF9800",
  ornLt:"#FFCC80",green:"#00E676",greenDk:"#1B5E20",red:"#FF5252",redLt:"#FF8A80",
  white:"#FFFFFF",grey:"#616161",div:"#2C2C2C",rBg:"#0A1628",rLn:"#26C6DA",
  rS:"#00E676",rE:"#FF5252",
};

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
  ".":[[0],[0],[0],[0],[1]],
  ":":[[0],[1],[0],[1],[0]],
  "/":[[0,0,1],[0,1,0],[0,1,0],[1,0,0],[1,0,0]],
  "m":[[0,1,0,1,0],[1,0,1,0,1],[1,0,1,0,1],[1,0,1,0,1],[1,0,1,0,1]], // double-hump
  "k":[[1,0,1],[1,1,0],[1,0,0],[1,1,0],[1,0,1]],
  "h":[[1,0,1],[1,0,1],[1,1,1],[1,0,1],[1,0,1]],
  "+":[[0,1,0],[1,1,1],[0,1,0],[0,0,0],[0,0,0]],
  "u":[[1,0,1],[1,0,1],[1,0,1],[1,0,1],[0,1,1]],
  "d":[[0,0,1],[0,1,1],[1,0,1],[1,0,1],[0,1,1]],
  "o":[[0,1,0],[1,0,1],[1,0,1],[1,0,1],[0,1,0]],
  "s":[[0,1,1],[1,0,0],[0,1,0],[0,0,1],[1,1,0]],
  " ":[[0],[0],[0],[0],[0]],
};

const pfCharW = (ch, S) => ((PF[ch]?.[0]?.length ?? 1) + 1) * S;
const pfWidth = (str, S) => [...str].reduce((w, c) => w + pfCharW(c, S), 0) - S;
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
const pfCenter = (ctx, str, y, col, S) =>
  pfDraw(ctx, str, Math.round((SIZE - pfWidth(str, S)) / 2), y, col, S);

const RUNNER = [[0,0,1,1,0,0],[0,0,1,1,0,0],[0,1,1,1,1,0],[1,0,1,0,0,0],[0,1,1,0,1,0],[0,0,1,0,1,0],[0,1,0,0,0,1]];
const HEART  = [[0,1,0,1,0],[1,1,1,1,1],[1,1,1,1,1],[0,1,1,1,0],[0,0,1,0,0]];
const ELEV   = [[0,0,1,0,0],[0,1,1,1,0],[1,0,1,0,1],[0,0,1,0,0],[0,0,1,0,0]];
const CLOCK  = [[0,1,1,1,0],[1,0,0,0,1],[1,0,1,1,1],[1,0,0,0,1],[0,1,1,1,0]];

function ico(ctx, px, x, y, col) {
  ctx.fillStyle = col;
  for (let r = 0; r < px.length; r++)
    for (let c = 0; c < px[r].length; c++)
      if (px[r][c]) ctx.fillRect(x + c, y + r, 1, 1);
}

function mk() {
  const cv = createCanvas(SIZE, SIZE);
  const cx = cv.getContext("2d");
  cx.antialias = "none";
  cx.fillStyle = C.bg; cx.fillRect(0, 0, SIZE, SIZE);
  return { cv, cx };
}

function zoom(cv) {
  const out = createCanvas(SIZE * ZOOM, SIZE * ZOOM);
  const ox = out.getContext("2d");
  ox.imageSmoothingEnabled = false;
  // Draw each pixel as a ZOOM×ZOOM block
  const src = cv.getContext("2d");
  const { data } = src.getImageData(0, 0, SIZE, SIZE);
  for (let y = 0; y < SIZE; y++) {
    for (let x = 0; x < SIZE; x++) {
      const i = (y * SIZE + x) * 4;
      ox.fillStyle = `rgb(${data[i]},${data[i+1]},${data[i+2]})`;
      ox.fillRect(x * ZOOM, y * ZOOM, ZOOM, ZOOM);
    }
  }
  // Grid overlay
  ox.strokeStyle = "rgba(80,80,80,0.3)";
  ox.lineWidth = 0.5;
  for (let x = 0; x <= SIZE; x++) { ox.beginPath(); ox.moveTo(x*ZOOM,0); ox.lineTo(x*ZOOM,SIZE*ZOOM); ox.stroke(); }
  for (let y = 0; y <= SIZE; y++) { ox.beginPath(); ox.moveTo(0,y*ZOOM); ox.lineTo(SIZE*ZOOM,y*ZOOM); ox.stroke(); }
  return out;
}

function save(cv, name) {
  const buf = zoom(cv).toBuffer("image/png");
  fs.writeFileSync(`/home/james/strava-pixoo/preview_${name}.png`, buf);
  console.log(`Saved preview_${name}.png  (${buf.length} bytes)`);
}

function fmtPace(distM, sec) {
  if (!distM || !sec) return "--:--";
  const s = sec / (distM / 1000);
  return `${Math.floor(s/60)}:${String(Math.floor(s%60)).padStart(2,"0")}`;
}
function fmtDate(iso) {
  return new Date(iso).toLocaleDateString("en-GB", { day:"numeric", month:"short" });
}

// ── Mock data ─────────────────────────────────────────────────────────────────
const MOCK_RUN = {
  distance: 10700,       // 10.70 km
  moving_time: 3720,     // 5:48/km
  total_elevation_gain: 85,
  average_heartrate: 163,
  kudos_count: 7,
  start_date_local: "2025-03-07T07:15:00Z",
  map: { summary_polyline: null }, // no route (null = blue bg + grid)
};
const WEEKLY_KM   = 38.5;
const WEEKLY_KUDOS = 14;
const WEEK_GOAL_KM = 50;

// ── Frame 0: route ────────────────────────────────────────────────────────────
{
  const { cv, cx } = mk();
  cx.fillStyle = C.rBg; cx.fillRect(0, 0, SIZE, 38);
  cx.fillStyle = "#0E1E30";
  for (let y=8; y<38; y+=8) cx.fillRect(0,y,SIZE,1);
  for (let x=8; x<SIZE; x+=8) cx.fillRect(x,0,1,38);
  cx.fillStyle = "#000000"; cx.fillRect(0, 38, SIZE, 26);
  const ICON_COL = 9;
  const dist = (MOCK_RUN.distance/1000).toFixed(2) + "km";
  const paceStr = fmtPace(MOCK_RUN.distance, MOCK_RUN.moving_time) + "/km";
  ico(cx, RUNNER, 1, 42, C.orange);
  pfDraw(cx, dist, ICON_COL, 41, C.orange, 2);
  ico(cx, CLOCK, 2, 55, C.tealLt);
  pfDraw(cx, paceStr, ICON_COL, 53, C.white, 2);
  save(cv, "frame0_route");
  console.log(`  Frame0 dist "${dist}" width@S2: ${pfWidth(dist,2)}px`);
  console.log(`  Frame0 pace "${paceStr}" width@S2: ${pfWidth(paceStr,2)}px`);
}

// ── Frame 1: last run ─────────────────────────────────────────────────────────
{
  const { cv, cx } = mk();
  const run = MOCK_RUN;

  // Header
  cx.fillStyle = C.teal; cx.fillRect(0, 0, SIZE, 12);
  ico(cx, RUNNER, 1, 2, C.tealLt);
  cx.fillStyle = C.white; cx.font = "bold 8px 'Noto'";
  cx.fillText("LAST RUN", 10, 10);

  // Distance
  const dist = (run.distance/1000).toFixed(2) + "km";
  pfCenter(cx, dist, 13, C.orange, 2);

  // Pace
  const paceStr = fmtPace(run.distance, run.moving_time) + "/km";
  pfCenter(cx, paceStr, 25, C.white, 2);

  // Elev + HR
  const elevStr = "+" + Math.round(run.total_elevation_gain);
  const hrNum = String(Math.round(run.average_heartrate));
  {
    const ew = pfWidth(elevStr, 2);
    if (5 + 2 + ew <= 30) { ico(cx, ELEV, 1, 37, C.cyan); pfDraw(cx, elevStr, 8, 37, C.cyan, 2); }
    else                   { pfDraw(cx, elevStr, 2, 37, C.cyan, 2); }
  }
  const hw = pfWidth(hrNum, 2);
  const hrX = SIZE - 2 - hw;
  pfDraw(cx, hrNum, hrX, 37, C.redLt, 2);
  ico(cx, HEART, hrX - 7, 37, C.red);

  // Divider
  cx.fillStyle = C.div; cx.fillRect(0, 49, SIZE, 1);

  // Footer: date canvas (left) + pixel heart+kudos (right)
  cx.fillStyle = C.grey; cx.font = "bold 8px 'Noto'";
  cx.fillText(fmtDate(run.start_date_local), 2, 63);
  if (run.kudos_count > 0) {
    const kStr = String(run.kudos_count);
    const kw = pfWidth(kStr, 2);
    const kx = SIZE - 2 - kw;
    pfDraw(cx, kStr, kx, 53, C.redLt, 2);
    ico(cx, HEART, kx - 7, 55, C.red);
  }

  save(cv, "frame1_run");

  // Width checks
  console.log(`  Frame1 dist "${dist}" width@S2: ${pfWidth(dist,2)}px`);
  console.log(`  Frame1 pace "${paceStr}" width@S2: ${pfWidth(paceStr,2)}px`);
  console.log(`  Frame1 elev "${elevStr}" width@S2: ${pfWidth(elevStr,2)}px (left)`);
  console.log(`  Frame1 HR "${hrNum}" width@S2: ${pfWidth(hrNum,2)}px + 7px icon = ${pfWidth(hrNum,2)+7}px (right)`);
  const rowW = pfWidth(elevStr,2) + 9 + pfWidth(hrNum,2) + 7;
  console.log(`  Frame1 elev+hr combined (with gap): ~${rowW}px (${rowW<=64?"✓ OK":"✗ OVERFLOW"})`);
}

// ── Frame 2: this week ────────────────────────────────────────────────────────
{
  const { cv, cx } = mk();

  // Header
  cx.fillStyle = C.greenDk; cx.fillRect(0, 0, SIZE, 12);
  cx.fillStyle = C.green; cx.font = "bold 8px 'Noto'";
  cx.fillText("THIS WEEK", 3, 10);

  // Weekly km
  const wkStr = WEEKLY_KM.toFixed(1) + "km";
  pfCenter(cx, wkStr, 13, C.green, 2);

  // Progress bar
  const fill = Math.min(1, WEEKLY_KM / WEEK_GOAL_KM);
  cx.fillStyle = "#1A3A1A"; cx.fillRect(4, 24, SIZE-8, 4);
  cx.fillStyle = C.green;   cx.fillRect(4, 24, Math.round((SIZE-8)*fill), 4);

  // Kudos number scale 3
  const kudStr = String(WEEKLY_KUDOS);
  const kudW = pfWidth(kudStr, 3);
  const grpW = 5 + 2 + kudW;
  const grpX = Math.round((SIZE - grpW) / 2);
  ico(cx, HEART, grpX, 29 + Math.round((15-5)/2), C.red);
  pfDraw(cx, kudStr, grpX + 7, 29, C.red, 3);

  // "kudos" label scale 2
  pfCenter(cx, "kudos", 45, C.redLt, 2);

  save(cv, "frame2_week");

  // Width checks
  console.log(`  Frame2 wk "${wkStr}" width@S2: ${pfWidth(wkStr,2)}px`);
  console.log(`  Frame2 kud "${kudStr}" width@S3: ${pfWidth(kudStr,3)}px + 7 = grpW=${5+2+pfWidth(kudStr,3)}px`);
  console.log(`  Frame2 "kudos" label width@S2: ${pfWidth("kudos",2)}px`);
}

// ── Kudos anim frame 7 (mid-animation, shows text) ───────────────────────────
{
  const COLS = [C.red, C.orange, "#FFEB3B", C.green, C.cyan, "#CE93D8"];
  function rng(seed) { let s=seed; return ()=>{ s=(s*1664525+1013904223)>>>0; return s/0xffffffff; }; }
  const f = 7;
  const { cv, cx } = mk();
  const r = rng(f*7919);
  cx.fillStyle=`rgb(${f%2?18:0},0,0)`; cx.fillRect(0,0,SIZE,SIZE);
  cx.strokeStyle=COLS[f%COLS.length]; cx.lineWidth=1; cx.beginPath();
  cx.arc(SIZE/2,SIZE/2,f*8+2,0,Math.PI*2); cx.stroke();
  for(let h=0;h<Math.min(f+1,8);h++)
    ico(cx,HEART,Math.round(r()*(SIZE-7)),Math.round(r()*(SIZE-6)),COLS[(h+f)%COLS.length]);
  cx.fillStyle=COLS[f%COLS.length]; cx.font="bold 9px 'Noto'";
  cx.fillText("+KUDOS!",Math.round((SIZE-cx.measureText("+KUDOS!").width)/2),24);
  pfCenter(cx,String(WEEKLY_KUDOS),28,C.white,4);
  cx.fillStyle=C.grey; cx.font="bold 8px 'Noto'";
  cx.fillText("this week",Math.round((SIZE-cx.measureText("this week").width)/2),56);
  save(cv, "frame3_kudos_anim");
  console.log(`  Kudos anim: total "${WEEKLY_KUDOS}" width@S4: ${pfWidth(String(WEEKLY_KUDOS),4)}px`);
}

console.log("\nAll previews saved to ~/strava-pixoo/preview_*.png");
console.log("Open them with: eog ~/strava-pixoo/preview_*.png");
