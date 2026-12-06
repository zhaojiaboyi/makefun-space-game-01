// The cockpit chrome: resource gauges, the discovery log, the minimap, the
// context prompt, and the banners that make a find land. DOM, not canvas,
// so the figures stay crisp at any window size.

import { ECONOMY, SHIP } from './config.js';

const el = (id) => document.getElementById(id);

export function makeHud() {
  const fuelBar = el('fuel-bar');
  const fuelNum = el('fuel-num');
  const hullBar = el('hull-bar');
  const hullNum = el('hull-num');
  const dataNum = el('data-num');
  const creditsNum = el('credits-num');
  const clockNum = el('clock-num');
  const speedNum = el('speed-num');
  const logList = el('log-list');
  const prompt = el('prompt');
  const banner = el('banner');
  const bannerTitle = el('banner-title');
  const bannerSub = el('banner-sub');
  const minimap = el('minimap');
  const mm = minimap.getContext('2d');
  let bannerTimer = 0;

  function log(timeText, text, kind = '') {
    const item = document.createElement('li');
    if (kind) item.className = kind;
    item.innerHTML = `<span class="log-time">${timeText}</span> ${text}`;
    logList.prepend(item);
    while (logList.children.length > 9) logList.removeChild(logList.lastChild);
  }

  function showBanner(title, sub) {
    bannerTitle.textContent = title;
    bannerSub.textContent = sub;
    banner.classList.add('show');
    bannerTimer = 3.2;
  }

  function update(state, dt) {
    const ship = state.ship;
    fuelBar.style.width = `${Math.max(0, ship.fuel)}%`;
    fuelBar.className = ship.fuel < 22 ? 'fill low' : 'fill';
    fuelNum.textContent = ship.fuel.toFixed(0);
    hullBar.style.width = `${Math.max(0, ship.hull)}%`;
    hullBar.className = ship.hull < 30 ? 'fill low' : 'fill hull';
    hullNum.textContent = ship.hull.toFixed(0);
    dataNum.textContent = String(state.data);
    creditsNum.textContent = String(state.credits);
    const left = Math.max(0, state.timeLeft);
    clockNum.textContent = `${Math.floor(left / 60)}:${String(Math.floor(left % 60)).padStart(2, '0')}`;
    clockNum.className = left < 45 ? 'num warn' : 'num';
    speedNum.textContent = `${Math.round(Math.hypot(ship.vx, ship.vy))} m/s`;
    if (bannerTimer > 0) {
      bannerTimer -= dt;
      if (bannerTimer <= 0) banner.classList.remove('show');
    }
    drawMinimap(state);
  }

  function setPrompt(text) {
    prompt.textContent = text;
    prompt.style.opacity = text ? '1' : '0';
  }

  function drawMinimap(state) {
    const w = minimap.width;
    const h = minimap.height;
    const scale = w / 6400;
    mm.fillStyle = 'rgba(4, 10, 22, 0.9)';
    mm.fillRect(0, 0, w, h);
    for (const body of state.sector.bodies) {
      if (body.kind === 'cache' && !body.revealed) continue;
      mm.fillStyle = body.kind === 'station' ? '#ffb454' : body.kind === 'depot' ? '#6fe3a5' : body.scanned ? '#5d7d99' : '#79d8ff';
      mm.beginPath();
      mm.arc(body.x * scale, body.y * scale, body.kind === 'station' ? 3.4 : 2.2, 0, Math.PI * 2);
      mm.fill();
    }
    mm.save();
    mm.translate(state.ship.x * scale, state.ship.y * scale);
    mm.rotate(state.ship.angle);
    mm.fillStyle = '#ffffff';
    mm.beginPath();
    mm.moveTo(5, 0);
    mm.lineTo(-3.5, -2.6);
    mm.lineTo(-3.5, 2.6);
    mm.closePath();
    mm.fill();
    mm.restore();
  }

  return { log, showBanner, update, setPrompt };
}

/** The end-of-mission debrief figures, as one line of text for the screen. */
export function debriefLine(state) {
  const banked = state.bankedData * ECONOMY.dataValue + state.bankedCredits;
  return `Banked ${state.bankedData} survey data and ${state.bankedCredits} credits — mission score ${banked}. Hull ${Math.max(0, Math.round(state.ship.hull))}%, fuel ${Math.max(0, Math.round(state.ship.fuel))}% left.`;
}

export const FUEL_MAX = SHIP.fuelMax;
