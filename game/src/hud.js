// The broadcast HUD in the page's DOM: the scoreboard and clock, the possession
// bar, the controlled-player card, the goal banner, the event ticker and the
// title / pause / half-time / full-time overlays. It only reads the match.
import { TEAMS } from './config.js';

const $ = (id) => document.getElementById(id);

export function createHud(match) {
  const els = {
    score: $('score'),
    clock: $('clock'),
    half: $('halfLabel'),
    posHome: $('posHome'),
    posAway: $('posAway'),
    posTextHome: $('posTextHome'),
    posTextAway: $('posTextAway'),
    chip: $('playerChip'),
    chipNumber: $('chipNumber'),
    chipName: $('chipName'),
    chipRole: $('chipRole'),
    stamina: $('staminaFill'),
    banner: $('banner'),
    bannerTitle: $('bannerTitle'),
    bannerSub: $('bannerSub'),
    ticker: $('ticker'),
    power: $('power'),
    powerFill: $('powerFill'),
    overlayTitle: $('overlayTitle'),
    overlayPause: $('overlayPause'),
    overlayHalf: $('overlayHalf'),
    overlayFull: $('overlayFull'),
    finalScore: $('finalScore'),
    halfScore: $('halfScore'),
    statLine: $('statLine'),
  };
  const last = {};
  function text(el, value) {
    if (el && last[el.id] !== value) {
      el.textContent = value;
      last[el.id] = value;
    }
  }
  function show(el, on) {
    if (el && last[`${el.id}-show`] !== on) {
      el.classList.toggle('hidden', !on);
      last[`${el.id}-show`] = on;
    }
  }

  const home = TEAMS.home;
  const away = TEAMS.away;

  function update() {
    const h = match.hud();
    text(els.score, `${h.scoreHome} – ${h.scoreAway}`);
    text(els.clock, h.clock);
    text(els.half, h.halfLabel);
    els.posHome.style.width = `${Math.round(h.possession * 100)}%`;
    els.posAway.style.width = `${100 - Math.round(h.possession * 100)}%`;
    text(els.posTextHome, `${home.short} ${Math.round(h.possession * 100)}%`);
    text(els.posTextAway, `${Math.round((1 - h.possession) * 100)}% ${away.short}`);

    if (h.controlled) {
      show(els.chip, true);
      text(els.chipNumber, String(h.controlled.number));
      text(els.chipName, h.controlled.name);
      text(els.chipRole, h.controlled.role);
      els.stamina.style.width = `${Math.round(h.controlled.stamina * 100)}%`;
    } else {
      show(els.chip, false);
    }

    const b = h.banner;
    const breakOverlay = h.state === 'halftime' || h.state === 'fulltime';
    if (b && !breakOverlay) {
      show(els.banner, true);
      text(els.bannerTitle, b.title);
      text(els.bannerSub, b.sub);
      els.banner.className = `banner ${b.kind ?? ''}`;
    } else {
      show(els.banner, false);
    }

    // ticker
    const lines = h.feed.slice(0, 3);
    const key = lines.map((l) => l.text).join('|');
    if (last.ticker !== key) {
      els.ticker.innerHTML = lines
        .map((l) => `<div class="tick ${l.kind}">${l.text.replace(/[&<>]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c]))}</div>`)
        .join('');
      last.ticker = key;
    }

    show(els.overlayTitle, h.state === 'title');
    show(els.overlayPause, h.paused);
    show(els.overlayHalf, h.state === 'halftime');
    show(els.overlayFull, h.state === 'fulltime');
    if (h.state === 'halftime') text(els.halfScore, `${home.short} ${h.scoreHome} – ${h.scoreAway} ${away.short}`);
    if (h.state === 'fulltime') {
      text(els.finalScore, `${home.name} ${h.scoreHome} – ${h.scoreAway} ${away.name}`);
      text(els.statLine, `Shots ${h.shots.home}–${h.shots.away} · Passes ${h.passes.home}–${h.passes.away}`);
    }
  }

  function setPower(p) {
    show(els.power, p > 0.001);
    els.powerFill.style.width = `${Math.round(Math.min(1, p) * 100)}%`;
    els.powerFill.classList.toggle('hot', p > 0.75);
  }

  return { update, setPower };
}
