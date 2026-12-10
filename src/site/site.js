// Front page behavior: mobile menu, scroll reveals, the "try the rows" note keys,
// the gardener cards, and the Sound Library song cards (API first, static curated list as a fallback).
import './site.css';
import { GARDENERS, GARDENER_BY_ID } from '../data/gardeners.js';
import { FAMILIES, ROW_SHAPES, ROW_COLORS } from '../config.js';
import { rowNames, rowToMidi, midiToFreq } from '../audio/scales.js';

// ---------- header menu ----------
const nav = document.getElementById('nav');
const toggle = document.getElementById('navtoggle');
toggle.addEventListener('click', () => {
  const open = nav.classList.toggle('open');
  toggle.setAttribute('aria-expanded', String(open));
});
nav.querySelectorAll('.nav__links a').forEach((a) => a.addEventListener('click', () => nav.classList.remove('open')));

// ---------- reveal on scroll ----------
const io = 'IntersectionObserver' in window
  ? new IntersectionObserver((entries) => {
      for (const e of entries) {
        if (e.isIntersecting) {
          e.target.classList.add('in');
          io.unobserve(e.target);
        }
      }
    }, { threshold: 0.12 })
  : null;
const reveal = (el) => (io ? io.observe(el) : el.classList.add('in'));
document.querySelectorAll('.rv').forEach(reveal);

// ---------- try the rows: a tiny bell for each of the 8 notes ----------
let ctx = null;
function bell(freq) {
  ctx ??= new (window.AudioContext || window.webkitAudioContext)();
  if (ctx.state !== 'running') ctx.resume();
  const t = ctx.currentTime;
  const out = ctx.createGain();
  out.gain.setValueAtTime(0.0001, t);
  out.gain.exponentialRampToValueAtTime(0.35, t + 0.01);
  out.gain.exponentialRampToValueAtTime(0.0001, t + 1.4);
  out.connect(ctx.destination);
  for (const [mult, level] of [[1, 1], [2.01, 0.25], [3.02, 0.08]]) {
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.type = 'sine';
    o.frequency.value = freq * mult;
    g.gain.value = level;
    o.connect(g).connect(out);
    o.start(t);
    o.stop(t + 1.5);
  }
}

const keys = document.getElementById('rowkeys');
const names = rowNames(8, 'major_pentatonic', 'C4');
names.forEach((name, row) => {
  const b = document.createElement('button');
  b.className = 'key';
  b.type = 'button';
  b.style.setProperty('--c', ROW_COLORS[row]);
  b.style.height = `${70 + row * 12}px`;
  b.setAttribute('aria-label', `Row ${row + 1}: note ${name}`);
  b.innerHTML = `<span aria-hidden="true">${ROW_SHAPES[row]}</span>${name}`;
  b.addEventListener('click', () => {
    bell(midiToFreq(rowToMidi(row)));
    b.classList.add('on');
    setTimeout(() => b.classList.remove('on'), 160);
  });
  keys.append(b);
});

// ---------- gardeners ----------
const glist = document.getElementById('gardenerlist');
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
GARDENERS.forEach((g, i) => {
  const el = document.createElement('article');
  el.className = 'gcard rv';
  el.style.setProperty('--c', g.glow);
  el.style.setProperty('--rot', `${i % 2 ? 1.2 : -1.2}deg`);
  el.innerHTML = `
    <div class="gcard__pic"><img src="img/gardeners/${esc(g.id)}.jpg" alt="${esc(g.name)}" loading="lazy" width="360" height="400" /></div>
    <div class="gcard__body">
      <h3>${esc(g.name)}</h3>
      <p>${esc(g.personality)}</p>
      <p class="prop">🎒 ${esc(g.propLabel)}</p>
    </div>`;
  glist.append(el);
  reveal(el);
});

// ---------- the Sound Library ----------
const FAMILY_EMOJI = { flower: '🌷', mushroom: '🍄', tree: '🌳', fern: '🌿', crystal: '💎' };
const TAG_EMOJI = { calm: '😌', happy: '😄', funky: '🕺', dreamy: '💭', bouncy: '🦘', spooky: '👻' };
const songList = document.getElementById('songlist');
const filters = document.getElementById('songfilters');
let songs = [];
let activeTag = 'all';

async function loadSongs() {
  try {
    const r = await fetch('api/sounds/featured');
    if (r.ok) {
      const data = await r.json();
      if (data.items?.length) return data.items;
    }
  } catch {
    /* no API (static hosting): use the bundled copy */
  }
  const r = await fetch('songs/curated.json');
  return r.ok ? r.json() : [];
}

function songCard(s) {
  const g = GARDENER_BY_ID[s.gardener];
  const mix = Object.entries(s.plant_mix ?? {})
    .sort((a, b) => b[1] - a[1])
    .map(([f, n]) => `<span title="${n} ${esc(FAMILIES[f]?.label ?? f)}">${FAMILY_EMOJI[f] ?? ''}</span>`)
    .join('');
  const el = document.createElement('article');
  el.className = 'song';
  el.innerHTML = `
    <div class="song__pic">
      <img src="${esc(s.thumbnail_path)}" alt="" loading="lazy" width="720" height="450" />
      <span class="song__tempo">${Number(s.tempo)} BPM</span>
    </div>
    <div class="song__body">
      <h3>${esc(s.title)}</h3>
      <p class="song__by">by ${esc(s.maker_name)}${g ? ` · with ${esc(g.name)}` : ''}</p>
      ${s.blurb ? `<p class="song__blurb">${esc(s.blurb)}</p>` : ''}
      <div class="song__tags">${(s.tags ?? []).map((t) => `<span>${TAG_EMOJI[t] ?? ''} ${esc(t)}</span>`).join('')}</div>
      <div class="song__mix" aria-label="Plants in this song">${mix}</div>
      <a class="btn btn--yellow" href="play.html?s=${encodeURIComponent(s.share_code)}">▶ Play this song</a>
    </div>`;
  return el;
}

function renderSongs() {
  songList.replaceChildren(
    ...songs.filter((s) => activeTag === 'all' || s.tags?.includes(activeTag)).map(songCard)
  );
}

function renderFilters() {
  const tags = ['all', ...new Set(songs.flatMap((s) => s.tags ?? []))];
  filters.replaceChildren(
    ...tags.map((t) => {
      const b = document.createElement('button');
      b.className = 'filter';
      b.type = 'button';
      b.textContent = t === 'all' ? '✨ All songs' : `${TAG_EMOJI[t] ?? ''} ${t[0].toUpperCase()}${t.slice(1)}`;
      b.setAttribute('aria-pressed', String(t === activeTag));
      b.addEventListener('click', () => {
        activeTag = t;
        filters.querySelectorAll('.filter').forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
        renderSongs();
      });
      return b;
    })
  );
}

loadSongs()
  .then((list) => {
    songs = list;
    renderFilters();
    renderSongs();
  })
  .catch(() => {
    songList.innerHTML = '<p class="songs__loading">The songs are napping. Try again in a moment!</p>';
  });

