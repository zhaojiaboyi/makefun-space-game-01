// Driftward — boot, the fixed-step loop, screen wiring, and the bridge
// between the mission rules and the cockpit chrome.

import { makeAudio } from './audio.js';
import { STEP } from './config.js';
import { SCREEN_CHART, SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE, contextPrompt, makeGame, missionScore, stepGame } from './game.js';
import { debriefLine, makeHud } from './hud.js';
import { makeInput, readControls } from './input.js';
import { drawSectorChart, drawWorld, followCamera, makeCamera } from './render.js';
import { stageShot } from './shots.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const view = { width: 0, height: 0 };

function resize() {
  view.width = window.innerWidth;
  view.height = window.innerHeight;
  canvas.width = view.width;
  canvas.height = view.height;
}
window.addEventListener('resize', resize);
resize();

const params = new URLSearchParams(window.location.search);
const seed = Number(params.get('seed')) || 20261204;
const shotName = params.get('shot');

const input = makeInput(window);
const audio = makeAudio();
const hud = makeHud();
const camera = makeCamera();
let state = makeGame(seed);
let frozen = false;
let scanPingAt = 0;

if (shotName) {
  stageShot(shotName, state);
  frozen = true;
  // Drain the staged run's events into the log so the frame tells its story.
  for (const event of state.events) hud.log(event.at, event.text, event.kind);
  const find = [...state.events].reverse().find((e) => e.type === 'discovery' || e.type === 'artifact');
  if (find && state.screen === SCREEN_PLAY) hud.showBanner('DISCOVERY', find.text);
  camera.x = state.ship.x - view.width / 2;
  camera.y = state.ship.y - view.height / 2;
  document.body.classList.add('shot');
}

function drainEvents() {
  for (const event of state.events) {
    hud.log(event.at, event.text, event.kind);
    if (event.type === 'discovery' || event.type === 'artifact') {
      hud.showBanner('DISCOVERY', event.text);
      audio.discovery();
    } else if (event.type === 'signal') {
      hud.showBanner('SIGNAL', event.text);
      audio.warn();
    } else if (event.type === 'bank' || event.type === 'refuel' || event.type === 'repair') {
      audio.bank();
    } else if (event.type === 'hurt' || event.type === 'warn') {
      audio.hurt();
    }
  }
  state.events.length = 0;
}

function launch() {
  audio.unlock();
  if (state.screen === SCREEN_TITLE) {
    state.screen = SCREEN_PLAY;
    hud.log('00:00', 'Survey ship away from Port Meridian. Chart the Meridian Reach; bank what you find.');
  } else if (state.screen === SCREEN_OVER) {
    state = makeGame(seed);
    state.screen = SCREEN_PLAY;
    camera.x = state.ship.x - view.width / 2;
    camera.y = state.ship.y - view.height / 2;
    hud.log('00:00', 'New sortie. Same sky, steadier hand.');
  }
}

let last = performance.now();
let accumulator = 0;

function frame(now) {
  requestAnimationFrame(frame);
  const elapsed = Math.min(0.1, (now - last) / 1000);
  last = now;
  const time = now / 1000;

  if (!frozen) {
    accumulator += elapsed;
    while (accumulator >= STEP) {
      accumulator -= STEP;
      if (state.screen === SCREEN_PLAY || state.screen === SCREEN_CHART) {
        const screenShip = { x: state.ship.x - camera.x, y: state.ship.y - camera.y };
        const controls = readControls(input, state.ship, screenShip);
        const actions = {
          scan: input.held('KeyF') || input.held('Space'),
          bank: input.tapped('KeyE'),
          refuel: input.tapped('KeyR'),
          repair: input.tapped('KeyT'),
        };
        stepGame(state, controls, actions, STEP);
        audio.setThrust(state.ship.thrusting);
        if (state.ship.scanning && state.time - scanPingAt > 0.35) {
          scanPingAt = state.time;
          audio.scanPing(state.ship.scanProgress);
        }
      }
    }
    if (input.anyTapped('KeyM', 'Tab') && (state.screen === SCREEN_PLAY || state.screen === SCREEN_CHART)) {
      state.screen = state.screen === SCREEN_CHART ? SCREEN_PLAY : SCREEN_CHART;
    }
    if (input.anyTapped('Enter', 'Space') && state.screen !== SCREEN_PLAY && state.screen !== SCREEN_CHART) launch();
    if (input.mouse().down && state.screen === SCREEN_TITLE) launch();
    drainEvents();
    followCamera(camera, state.ship, view);
  }

  drawWorld(ctx, state, camera, view, time);
  if (state.screen === SCREEN_CHART) drawSectorChart(ctx, state, view);
  if (state.screen === SCREEN_TITLE) drawTitle(time);
  if (state.screen === SCREEN_OVER) drawOver();
  hud.update(state, frozen ? 0 : elapsed);
  hud.setPrompt(contextPrompt(state));
  input.endFrame();
}

function drawTitle(time) {
  ctx.fillStyle = 'rgba(3, 8, 18, 0.55)';
  ctx.fillRect(0, 0, view.width, view.height);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffb454';
  ctx.font = '700 64px "Segoe UI", system-ui, sans-serif';
  ctx.fillText('DRIFTWARD', view.width / 2, view.height * 0.3);
  ctx.fillStyle = '#e8f4ff';
  ctx.font = '20px "Segoe UI", system-ui, sans-serif';
  ctx.fillText('Chart the Meridian Reach. Bank what you find. Mind the fuel.', view.width / 2, view.height * 0.3 + 44);
  ctx.font = '15px "Segoe UI", system-ui, sans-serif';
  ctx.fillStyle = '#8fb3cc';
  const lines = [
    'W / ↑ — thrust · A D / ← → — turn · S / ↓ — brake · or hold the mouse to steer',
    'Hold F near a world to scan it · E bank · R refuel · T repair at Port Meridian',
    'M — sector chart · Six minutes on the clock. Unbanked data is lost.',
    '',
    `Sector seed ${seed} · Click or press Enter to launch`,
  ];
  lines.forEach((line, i) => ctx.fillText(line, view.width / 2, view.height * 0.3 + 92 + i * 26));
  ctx.globalAlpha = 0.6 + 0.4 * Math.sin(time * 2);
  ctx.fillStyle = '#ffb454';
  ctx.font = '600 17px "Segoe UI", system-ui, sans-serif';
  ctx.fillText('▶ LAUNCH', view.width / 2, view.height * 0.3 + 92 + lines.length * 26 + 18);
  ctx.globalAlpha = 1;
}

function wrapText(text, maxChars) {
  const words = text.split(' ');
  const lines = [];
  let line = '';
  for (const word of words) {
    if ((line + ' ' + word).trim().length > maxChars && line) { lines.push(line); line = word; }
    else line = (line + ' ' + word).trim();
  }
  if (line) lines.push(line);
  return lines;
}

function drawOver() {
  ctx.fillStyle = 'rgba(3, 8, 18, 0.72)';
  ctx.fillRect(0, 0, view.width, view.height);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffb454';
  ctx.font = '700 40px "Segoe UI", system-ui, sans-serif';
  ctx.fillText('MISSION DEBRIEF', view.width / 2, view.height * 0.32);
  ctx.fillStyle = '#e8f4ff';
  ctx.font = '17px "Segoe UI", system-ui, sans-serif';
  const reasonLines = wrapText(state.overReason, 74);
  reasonLines.forEach((line, i) => ctx.fillText(line, view.width / 2, view.height * 0.32 + 44 + i * 24));
  const below = view.height * 0.32 + 44 + reasonLines.length * 24;
  ctx.font = '600 22px "Segoe UI", system-ui, sans-serif';
  ctx.fillText(`Mission score: ${missionScore(state)}`, view.width / 2, below + 40);
  ctx.font = '15px "Segoe UI", system-ui, sans-serif';
  ctx.fillStyle = '#8fb3cc';
  ctx.fillText(debriefLine(state), view.width / 2, below + 74);
  ctx.fillText(`${state.discoveries} worlds surveyed · Press Enter to fly again`, view.width / 2, below + 106);
}

requestAnimationFrame(frame);
