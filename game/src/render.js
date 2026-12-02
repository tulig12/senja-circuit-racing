// Senja Circuit — one canvas, flat painterly dusk: the lake glowing orange,
// the dark ribbon of road with red-white kerbs, the market's string lights,
// the palm grove, and the HUD drawn on top of it all.

import { VIEW_W, VIEW_H, ROAD_HALF, TOTAL_LAPS, LAKE, BOOST_PADS, START_T, COLORS } from './config.js';
import { pointAt, racePosition, formatTime } from './world.js';

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function strokePath(ctx, track, width, style) {
  ctx.beginPath();
  const pts = track.points;
  ctx.moveTo(pts[0][0], pts[0][1]);
  for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0], pts[i][1]);
  ctx.closePath();
  ctx.lineWidth = width;
  ctx.strokeStyle = style;
  ctx.lineJoin = 'round';
  ctx.stroke();
}

function drawCar(ctx, car, time) {
  ctx.save();
  ctx.translate(car.x, car.y);
  ctx.rotate(car.angle);
  // Soft shadow, stretched long in the low sun.
  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  ctx.beginPath();
  ctx.ellipse(4, 6, 24, 13, 0, 0, Math.PI * 2);
  ctx.fill();
  const body = car.driver.color, dark = car.driver.dark;
  roundRect(ctx, -22, -11, 44, 22, 7);
  ctx.fillStyle = body;
  ctx.fill();
  ctx.strokeStyle = dark;
  ctx.lineWidth = 2;
  ctx.stroke();
  // Cabin + roof number.
  roundRect(ctx, -8, -9, 18, 18, 5);
  ctx.fillStyle = '#20242e';
  ctx.fill();
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 11px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(String(car.driver.number), 1, 0.5);
  // Nose stripe and headlights.
  ctx.fillStyle = dark;
  ctx.fillRect(14, -11, 5, 22);
  ctx.fillStyle = '#ffe9a8';
  ctx.fillRect(20, -8, 2, 4);
  ctx.fillRect(20, 4, 2, 4);
  // Nitro flame.
  if (car.boost > 0.4) {
    ctx.fillStyle = `rgba(120,200,255,${0.5 + 0.4 * Math.sin(time * 40)})`;
    ctx.beginPath();
    ctx.moveTo(-22, -6);
    ctx.lineTo(-22 - 14 - car.boost * 12, 0);
    ctx.lineTo(-22, 6);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();
}

function drawWorld(ctx, race, cam) {
  const track = race.track;
  const t = race.time;
  ctx.save();
  // Scale first, then translate by the world point at the screen's top-left:
  // translating before scaling would scale the translation itself and shift
  // the whole world off-centre.
  ctx.scale(cam.zoom, cam.zoom);
  ctx.translate(-cam.wx0, -cam.wy0);
  // Grass with mown patches.
  ctx.fillStyle = COLORS.grass;
  ctx.fillRect(cam.wx0 - 60, cam.wy0 - 60, cam.wx1 - cam.wx0 + 120, cam.wy1 - cam.wy0 + 120);
  ctx.fillStyle = COLORS.grassDark;
  for (let i = 0; i < 26; i++) {
    const px = ((i * 397) % 2000) + 40, py = ((i * 571) % 1400) + 40;
    ctx.beginPath();
    ctx.ellipse(px, py, 90 + (i % 5) * 22, 46 + (i % 3) * 14, (i % 7) * 0.3, 0, Math.PI * 2);
    ctx.fill();
  }
  // Rice paddies west of the loop.
  ctx.fillStyle = COLORS.paddy;
  ctx.fillRect(40, 480, 170, 420);
  ctx.strokeStyle = COLORS.paddyLine;
  ctx.lineWidth = 3;
  for (let y = 500; y < 890; y += 28) {
    ctx.beginPath(); ctx.moveTo(48, y); ctx.lineTo(202, y); ctx.stroke();
  }
  // The lake, catching the sunset.
  const lg = ctx.createRadialGradient(LAKE.x - 120, LAKE.y - 60, 40, LAKE.x, LAKE.y, LAKE.rx);
  lg.addColorStop(0, COLORS.lakeGlow);
  lg.addColorStop(0.45, '#c96a3a');
  lg.addColorStop(1, COLORS.lakeDeep);
  ctx.fillStyle = lg;
  ctx.beginPath();
  ctx.ellipse(LAKE.x, LAKE.y, LAKE.rx, LAKE.ry, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,220,150,0.5)';
  ctx.lineWidth = 2;
  for (let i = 0; i < 9; i++) {
    const yy = LAKE.y - 150 + i * 38;
    const w = 60 + 90 * Math.sin(i * 1.7 + t * 0.7);
    ctx.beginPath();
    ctx.moveTo(LAKE.x - w, yy + Math.sin(t * 1.3 + i) * 4);
    ctx.lineTo(LAKE.x + w, yy + Math.cos(t * 1.1 + i) * 4);
    ctx.stroke();
  }
  // Sandy shore.
  ctx.strokeStyle = COLORS.sand;
  ctx.lineWidth = 10;
  ctx.beginPath();
  ctx.ellipse(LAKE.x, LAKE.y, LAKE.rx + 8, LAKE.ry + 8, 0, 0, Math.PI * 2);
  ctx.stroke();
  // Road: pale edge, dark asphalt, dashed centre line.
  strokePath(ctx, track, ROAD_HALF * 2 + 12, COLORS.edge);
  strokePath(ctx, track, ROAD_HALF * 2, COLORS.asphalt);
  ctx.setLineDash([26, 34]);
  strokePath(ctx, track, 3, 'rgba(242,234,216,0.55)');
  ctx.setLineDash([]);
  // Red-white kerbs through the hairpin (spline 0.68..0.80) and the S-curves.
  drawKerbs(ctx, track, 0.68, 0.80);
  drawKerbs(ctx, track, 0.30, 0.40);
  // Boost strips: glowing bands across the road.
  for (const pad of BOOST_PADS) {
    const p = pointAt(track, pad);
    const nx = -p.tangent[1], ny = p.tangent[0];
    const glow = 0.55 + 0.35 * Math.sin(t * 6 + pad * 40);
    ctx.strokeStyle = `rgba(80,220,255,${glow})`;
    ctx.lineWidth = 10;
    ctx.beginPath();
    ctx.moveTo(p.point[0] - nx * ROAD_HALF, p.point[1] - ny * ROAD_HALF);
    ctx.lineTo(p.point[0] + nx * ROAD_HALF, p.point[1] + ny * ROAD_HALF);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(255,255,255,0.85)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(p.point[0] - nx * ROAD_HALF, p.point[1] - ny * ROAD_HALF);
    ctx.lineTo(p.point[0] + nx * ROAD_HALF, p.point[1] + ny * ROAD_HALF);
    ctx.stroke();
  }
  // Start/finish gantry: checkered band across the road, posts, flags.
  drawGantry(ctx, track);
  // Market stalls and string lights along the start straight.
  drawMarket(ctx, track, t);
  // The old mosque by the hairpin.
  drawMosque(ctx, track);
  // Palm grove on the home stretch.
  drawPalms(ctx);
  // Skid marks, then cars, then smoke and sparks.
  for (const s of race.skids) {
    ctx.save();
    ctx.translate(s.x, s.y);
    ctx.rotate(s.angle);
    ctx.fillStyle = `rgba(10,10,14,${0.5 * s.life})`;
    ctx.fillRect(-14, -13, 26, 4);
    ctx.fillRect(-14, 9, 26, 4);
    ctx.restore();
  }
  for (const car of race.cars) drawCar(ctx, car, t);
  for (const p of race.particles) {
    const a = Math.max(0, p.life / p.max);
    if (p.kind === 'smoke') {
      ctx.fillStyle = `rgba(220,220,220,${0.35 * a})`;
      ctx.beginPath(); ctx.arc(p.x, p.y, p.size * (1.6 - a * 0.6), 0, Math.PI * 2); ctx.fill();
    } else if (p.kind === 'flame') {
      ctx.fillStyle = `rgba(140,210,255,${a})`;
      ctx.beginPath(); ctx.arc(p.x, p.y, p.size * a, 0, Math.PI * 2); ctx.fill();
    } else if (p.kind === 'ring') {
      ctx.strokeStyle = `rgba(120,220,255,${a})`;
      ctx.lineWidth = 4;
      ctx.beginPath(); ctx.arc(p.x, p.y, p.size * (1.6 - a), 0, Math.PI * 2); ctx.stroke();
    }
  }
  // Crowd dots behind the fence on the start straight.
  drawCrowd(ctx, track, t);
  ctx.restore();
}

function drawKerbs(ctx, track, from, to) {
  const n = 26;
  for (let i = 0; i < n; i++) {
    const f = from + ((to - from) * i) / n;
    const p = pointAt(track, f);
    const nx = -p.tangent[1], ny = p.tangent[0];
    for (const side of [-1, 1]) {
      ctx.fillStyle = i % 2 === 0 ? COLORS.kerbRed : COLORS.kerbWhite;
      ctx.save();
      ctx.translate(p.point[0] + nx * side * (ROAD_HALF + 2), p.point[1] + ny * side * (ROAD_HALF + 2));
      ctx.rotate(Math.atan2(p.tangent[1], p.tangent[0]));
      ctx.fillRect(-8, -7, 16, 7);
      ctx.restore();
    }
  }
}

function drawGantry(ctx, track) {
  const p = pointAt(track, START_T);
  const nx = -p.tangent[1], ny = p.tangent[0];
  const ang = Math.atan2(p.tangent[1], p.tangent[0]);
  ctx.save();
  ctx.translate(p.point[0], p.point[1]);
  ctx.rotate(ang);
  // Checkered band.
  const cols = 14, cw = (ROAD_HALF * 2 + 16) / cols;
  for (let i = 0; i < cols; i++) {
    ctx.fillStyle = i % 2 === 0 ? '#111' : '#fff';
    ctx.fillRect(-cw * cols / 2 + i * cw, -ROAD_HALF - 8, cw, 10);
  }
  // Posts and flags.
  ctx.fillStyle = '#3a3a44';
  ctx.fillRect(-4, -ROAD_HALF - 34, 8, 26);
  ctx.fillRect(-4, ROAD_HALF + 8, 8, 26);
  ctx.fillStyle = '#ffc233';
  ctx.beginPath();
  ctx.moveTo(4, -ROAD_HALF - 34); ctx.lineTo(26, -ROAD_HALF - 27); ctx.lineTo(4, -ROAD_HALF - 20);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#ff4d4d';
  ctx.beginPath();
  ctx.moveTo(4, ROAD_HALF + 8); ctx.lineTo(26, ROAD_HALF + 15); ctx.lineTo(4, ROAD_HALF + 22);
  ctx.closePath(); ctx.fill();
  ctx.restore();
}

function drawMarket(ctx, track, t) {
  // Stalls sit just south of the bottom straight, string lights above them.
  const stalls = [
    { x: 640, y: 1300, c: '#ff5a5a' }, { x: 820, y: 1312, c: '#ffb03a' },
    { x: 1010, y: 1300, c: '#4ecdc4' }, { x: 1200, y: 1312, c: '#ff7ab8' },
    { x: 1390, y: 1300, c: '#9b7bff' },
  ];
  for (const s of stalls) {
    ctx.fillStyle = s.c;
    ctx.fillRect(s.x - 34, s.y - 12, 68, 26);
    ctx.fillStyle = 'rgba(255,255,255,0.85)';
    ctx.fillRect(s.x - 34, s.y - 20, 68, 8);
    ctx.fillStyle = '#5a3a1a';
    ctx.fillRect(s.x - 30, s.y + 14, 60, 6);
  }
  // String lights sagging between poles along the straight.
  ctx.strokeStyle = 'rgba(40,30,20,0.8)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(560, 1252);
  ctx.quadraticCurveTo(1000, 1290, 1460, 1252);
  ctx.stroke();
  for (let i = 0; i <= 24; i++) {
    const x = 560 + (900 * i) / 24;
    const y = 1252 + Math.sin((i / 24) * Math.PI) * 30;
    const glow = 0.6 + 0.4 * Math.sin(t * 3 + i * 1.3);
    ctx.fillStyle = `rgba(255,214,106,${glow})`;
    ctx.beginPath(); ctx.arc(x, y, 4, 0, Math.PI * 2); ctx.fill();
  }
}

function drawMosque(ctx, track) {
  const p = pointAt(track, 0.72);
  const x = p.point[0] - 150, y = p.point[1] - 60;
  ctx.fillStyle = '#e8dcc0';
  ctx.fillRect(x - 34, y - 10, 68, 44);
  ctx.fillStyle = '#2f7d5b';
  ctx.beginPath(); ctx.arc(x, y - 10, 22, Math.PI, 0); ctx.fill();
  ctx.fillRect(x - 2, y - 44, 4, 14);
  ctx.fillStyle = '#2f7d5b';
  ctx.fillRect(x - 52, y - 6, 8, 40);
  ctx.fillRect(x + 44, y - 6, 8, 40);
  ctx.beginPath(); ctx.arc(x - 48, y - 6, 6, Math.PI, 0); ctx.fill();
  ctx.beginPath(); ctx.arc(x + 48, y - 6, 6, Math.PI, 0); ctx.fill();
}

function drawPalms(ctx) {
  const palms = [
    [420, 900], [480, 830], [380, 780], [1700, 1150], [1640, 1240],
    [1560, 300], [700, 130], [1150, 130], [90, 700], [1900, 500],
  ];
  for (const [x, y] of palms) {
    ctx.strokeStyle = '#6b4a26';
    ctx.lineWidth = 5;
    ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + 4, y - 22); ctx.stroke();
    ctx.fillStyle = '#2e7d32';
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      ctx.beginPath();
      ctx.ellipse(x + 4 + Math.cos(a) * 14, y - 22 + Math.sin(a) * 8, 15, 6, a, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

function drawCrowd(ctx, track, t) {
  for (let i = 0; i < 34; i++) {
    const f = 0.005 + (i / 34) * 0.11;
    const p = pointAt(track, f);
    const nx = -p.tangent[1], ny = p.tangent[0];
    const side = 78;
    const bob = Math.sin(t * 4 + i * 1.7) * 1.5;
    const x = p.point[0] + nx * side, y = p.point[1] + ny * side + bob;
    ctx.fillStyle = ['#ff5a5a', '#ffd76a', '#4ecdc4', '#9b7bff', '#fff'][i % 5];
    ctx.beginPath(); ctx.arc(x, y, 4, 0, Math.PI * 2); ctx.fill();
  }
  // Fence line.
  ctx.strokeStyle = 'rgba(240,230,210,0.5)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  const a = pointAt(track, 0.0), b = pointAt(track, 0.12);
  ctx.moveTo(a.point[0] - (-a.tangent[1]) * 70, a.point[1] - a.tangent[0] * 70);
  ctx.lineTo(b.point[0] - (-b.tangent[1]) * 70, b.point[1] - b.tangent[0] * 70);
  ctx.stroke();
}

// ---- HUD ----

function drawHud(ctx, race) {
  const player = race.cars.find((c) => c.driver.player);
  const pos = racePosition(race, player);
  ctx.save();
  // Top-left: lap counter, position badge, race timer.
  ctx.fillStyle = 'rgba(12,8,28,0.72)';
  roundRect(ctx, 18, 16, 250, 108, 12);
  ctx.fill();
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 34px sans-serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  ctx.fillText(`LAP ${Math.min(player.lap, TOTAL_LAPS)}/${TOTAL_LAPS}`, 34, 58);
  ctx.fillStyle = pos === 1 ? '#ffc233' : '#fff';
  ctx.font = 'bold 30px sans-serif';
  ctx.fillText(`P${pos}`, 196, 58);
  ctx.fillStyle = '#ffd76a';
  ctx.font = '20px sans-serif';
  ctx.fillText(formatTime(race.raceTime), 34, 92);
  if (player.lastLap > 0) {
    ctx.fillStyle = '#bfe8ff';
    ctx.font = '16px sans-serif';
    ctx.fillText(`Lap terakhir ${formatTime(player.lastLap)}`, 34, 114);
  }
  // Bottom-right: speed readout + needle gauge + nitro bar.
  const kmh = Math.round(player.speed * 1.15);
  ctx.fillStyle = 'rgba(12,8,28,0.72)';
  roundRect(ctx, VIEW_W - 268, VIEW_H - 128, 250, 110, 12);
  ctx.fill();
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 46px sans-serif';
  ctx.textAlign = 'right';
  ctx.fillText(String(kmh), VIEW_W - 78, VIEW_H - 62);
  ctx.font = '16px sans-serif';
  ctx.fillStyle = '#ffd76a';
  ctx.fillText('km/h', VIEW_W - 34, VIEW_H - 62);
  // Needle gauge.
  const gx = VIEW_W - 208, gy = VIEW_H - 52, gr = 34;
  ctx.strokeStyle = 'rgba(255,255,255,0.35)';
  ctx.lineWidth = 5;
  ctx.beginPath(); ctx.arc(gx, gy, gr, Math.PI, 0); ctx.stroke();
  const frac = Math.min(1, player.speed / 260);
  const na = Math.PI + frac * Math.PI;
  ctx.strokeStyle = '#ff5a3c';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(gx, gy);
  ctx.lineTo(gx + Math.cos(na) * (gr - 4), gy + Math.sin(na) * (gr - 4));
  ctx.stroke();
  // Nitro bar.
  ctx.fillStyle = 'rgba(255,255,255,0.25)';
  ctx.fillRect(VIEW_W - 248, VIEW_H - 34, 210, 10);
  ctx.fillStyle = player.nitro > 0.05 ? '#50dcff' : '#8899aa';
  ctx.fillRect(VIEW_W - 248, VIEW_H - 34, 210 * player.nitro, 10);
  ctx.fillStyle = '#bfe8ff';
  ctx.font = '13px sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('NITRO — Spasi / klik', VIEW_W - 248, VIEW_H - 44);
  if (player.offroad && race.phase === 'racing') {
    ctx.fillStyle = '#ffb03a';
    ctx.font = 'bold 18px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('Keluar trek — rumput memperlambat!', VIEW_W / 2, VIEW_H - 24);
  }
  drawMinimap(ctx, race);
  // Centre flash messages (GO!, LAP 2/3 ...).
  if (race.message && race.raceTime < race.messageUntil) {
    ctx.fillStyle = 'rgba(12,8,28,0.6)';
    roundRect(ctx, VIEW_W / 2 - 130, 150, 260, 64, 12);
    ctx.fill();
    ctx.fillStyle = '#ffd76a';
    ctx.font = 'bold 36px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(race.message, VIEW_W / 2, 196);
  }
  ctx.restore();
}

function drawMinimap(ctx, race) {
  const mw = 210, mh = 132, mx = 18, my = VIEW_H - mh - 18;
  ctx.fillStyle = 'rgba(12,8,28,0.72)';
  roundRect(ctx, mx, my, mw, mh, 10);
  ctx.fill();
  const sx = mw / 2100, sy = mh / 1500;
  ctx.save();
  ctx.translate(mx + 8, my + 8);
  ctx.scale(sx, sy);
  ctx.translate(60, 60);
  ctx.beginPath();
  const pts = race.track.points;
  ctx.moveTo(pts[0][0], pts[0][1]);
  for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0], pts[i][1]);
  ctx.closePath();
  ctx.strokeStyle = '#8a8a96';
  ctx.lineWidth = 26;
  ctx.stroke();
  ctx.strokeStyle = '#f2ead8';
  ctx.lineWidth = 30;
  ctx.setLineDash([2, 30]);
  ctx.stroke();
  ctx.setLineDash([]);
  for (const car of race.cars) {
    ctx.fillStyle = car.driver.color;
    ctx.beginPath();
    ctx.arc(car.x, car.y, 13, 0, Math.PI * 2);
    ctx.fill();
    if (car.driver.player) {
      ctx.strokeStyle = '#fff';
      ctx.lineWidth = 4;
      ctx.stroke();
    }
  }
  ctx.restore();
  ctx.fillStyle = '#fff';
  ctx.font = '13px sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('Telaga Senja', mx + 10, my + 16);
}

function drawCountdown(ctx, race) {
  const n = Math.ceil(race.countdown - 0.6);
  ctx.save();
  ctx.fillStyle = 'rgba(12,8,28,0.35)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffd76a';
  ctx.font = 'bold 26px sans-serif';
  ctx.fillText('SENJA CIRCUIT — GRAND PRIX TELAGA SENJA', VIEW_W / 2, 190);
  for (let i = 0; i < 3; i++) {
    const lit = n <= 3 - i;
    ctx.fillStyle = lit ? '#ff3b30' : '#3a2028';
    ctx.beginPath();
    ctx.arc(VIEW_W / 2 - 90 + i * 90, 300, 42, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#fff';
    ctx.lineWidth = 4;
    ctx.stroke();
  }
  ctx.fillStyle = '#fff';
  ctx.font = '20px sans-serif';
  ctx.fillText('Panah / WASD mengemudi — Spasi / klik nitro', VIEW_W / 2, 420);
  ctx.fillText('3 lap mengelilingi danau. Lewati semua checkpoint.', VIEW_W / 2, 452);
  ctx.restore();
}

function drawTitle(ctx, race) {
  const t = race.time;
  ctx.save();
  // Dusk sky over the lake, painted behind the title.
  const sky = ctx.createLinearGradient(0, 0, 0, VIEW_H);
  sky.addColorStop(0, COLORS.skyTop);
  sky.addColorStop(0.55, COLORS.skyMid);
  sky.addColorStop(0.8, COLORS.horizon);
  sky.addColorStop(1, '#3d1a2e');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  // Sun low over the water.
  ctx.fillStyle = COLORS.sunCore;
  ctx.beginPath();
  ctx.arc(VIEW_W / 2, 470, 64, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(255,150,60,0.5)';
  ctx.beginPath();
  ctx.ellipse(VIEW_W / 2, 560, 420, 60, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.8)';
  for (let i = 0; i < 40; i++) {
    const x = ((i * 173) % VIEW_W), y = 60 + ((i * 97) % 180);
    ctx.globalAlpha = 0.4 + 0.6 * Math.abs(Math.sin(t + i));
    ctx.fillRect(x, y, 2, 2);
  }
  ctx.globalAlpha = 1;
  ctx.textAlign = 'center';
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 84px sans-serif';
  ctx.fillText('SENJA CIRCUIT', VIEW_W / 2, 250);
  ctx.fillStyle = '#ffd76a';
  ctx.font = '28px sans-serif';
  ctx.fillText('Balapan senja di tepi danau', VIEW_W / 2, 300);
  ctx.fillStyle = '#fff';
  ctx.font = '20px sans-serif';
  ctx.fillText('Rani dan Kancil Kuning melawan Bimo, Sari, dan Pak Darto — 3 lap mengelilingi Telaga Senja.', VIEW_W / 2, 360);
  ctx.fillText('Panah / WASD — gas, rem, belok    •    Spasi / klik — nitro', VIEW_W / 2, 396);
  ctx.fillText('P — jeda    •    M — suara    •    R — balapan lagi', VIEW_W / 2, 426);
  const pulse = 0.65 + 0.35 * Math.sin(t * 3);
  ctx.fillStyle = `rgba(255,214,106,${pulse})`;
  ctx.font = 'bold 26px sans-serif';
  ctx.fillText('Tekan Enter atau klik untuk balapan', VIEW_W / 2, 500);
  ctx.restore();
}

function drawResults(ctx, race) {
  ctx.save();
  ctx.fillStyle = 'rgba(12,8,28,0.62)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  const player = race.cars.find((c) => c.driver.player);
  const myRow = race.results.find((r) => r.name === player.driver.name);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffd76a';
  ctx.font = 'bold 52px sans-serif';
  ctx.fillText(race.winner === 'Rani' ? 'RANI MENANG!' : `${race.winner.toUpperCase()} MENANG`, VIEW_W / 2, 130);
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 30px sans-serif';
  ctx.fillText(`Kamu finis P${myRow.place} — total ${formatTime(myRow.total)}`, VIEW_W / 2, 190);
  const best = myRow.best > 0 ? formatTime(myRow.best) : '--:--.---';
  ctx.font = '22px sans-serif';
  ctx.fillStyle = '#bfe8ff';
  ctx.fillText(`Lap terbaik: ${best}`, VIEW_W / 2, 228);
  ctx.font = 'bold 24px sans-serif';
  ctx.fillStyle = '#fff';
  let y = 290;
  for (const r of race.results) {
    ctx.fillStyle = r.color;
    ctx.fillText(`${r.place}. ${r.name}`, VIEW_W / 2 - 180, y);
    ctx.fillStyle = '#fff';
    ctx.textAlign = 'left';
    ctx.fillText(r.finished ? formatTime(r.total) : 'belum finis', VIEW_W / 2 + 40, y);
    ctx.textAlign = 'center';
    y += 42;
  }
  const pulse = 0.65 + 0.35 * Math.sin(race.time * 3);
  ctx.fillStyle = `rgba(255,214,106,${pulse})`;
  ctx.font = 'bold 24px sans-serif';
  ctx.fillText('Tekan R atau klik untuk balapan lagi', VIEW_W / 2, y + 30);
  ctx.restore();
}

function drawPaused(ctx) {
  ctx.save();
  ctx.fillStyle = 'rgba(12,8,28,0.6)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 44px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('JEDA — tekan P untuk lanjut', VIEW_W / 2, VIEW_H / 2);
  ctx.restore();
}

// Camera: follow the player, zoomed so the whole loop stays readable.
export function computeCamera(race, zoom = 0.62) {
  const player = race.cars.find((c) => c.driver.player);
  const shakeX = race.shake > 0 ? (race.rand() - 0.5) * race.shake * 18 : 0;
  const shakeY = race.shake > 0 ? (race.rand() - 0.5) * race.shake * 18 : 0;
  const cx = player.x + shakeX, cy = player.y + shakeY;
  const vw = VIEW_W / zoom, vh = VIEW_H / zoom;
  const x = Math.max(vw / 2 - 80, Math.min(2080 - vw / 2, cx)) - vw / 2;
  const y = Math.max(vh / 2 - 80, Math.min(1480 - vh / 2, cy)) - vh / 2;
  return {
    zoom, wx0: x, wy0: y, wx1: x + vw, wy1: y + vh,
  };
}

export function render(ctx, race, paused) {
  ctx.clearRect(0, 0, VIEW_W, VIEW_H);
  if (race.phase === 'title') { drawTitle(ctx, race); return; }
  const zoom = race.shotZoom || 0.62;
  const cam = computeCamera(race, zoom);
  drawWorld(ctx, race, cam);
  if (race.phase === 'countdown') drawCountdown(ctx, race);
  else drawHud(ctx, race);
  if (race.phase === 'results') drawResults(ctx, race);
  if (paused) drawPaused(ctx);
}
