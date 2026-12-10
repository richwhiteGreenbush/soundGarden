// Hazel's brain: the first-time tour, scripted hints (each shows once), music tips, and "Hush, Hazel".
// Progress is kept in this browser (localStorage), so there are no accounts.
import HINTS from './hints.json';

const KEY = 'soundgarden.tutor.v1';

function loadState() {
  try {
    return { seen: [], tourStep: 0, tourDone: false, hushed: false, ...JSON.parse(localStorage.getItem(KEY) || '{}') };
  } catch {
    return { seen: [], tourStep: 0, tourDone: false, hushed: false };
  }
}

export class Tutor {
  /** onShow(bubble|null) is called whenever the visible bubble changes. */
  constructor({ onShow }) {
    this.onShow = onShow;
    this.s = loadState();
    this.bubble = null;
    this.queue = [];
    this.lastInput = performance.now();
    this.emptyTime = 0;
    this.playTime = 0;
    this.nextTipAt = 150;
    this.showDelay = 0;
    this.tourActive = !this.s.tourDone;
  }

  save() {
    try {
      localStorage.setItem(KEY, JSON.stringify(this.s));
    } catch {
      /* ignore */
    }
  }

  get hushed() {
    return this.s.hushed;
  }

  setHushed(h) {
    this.s.hushed = h;
    this.save();
    if (h) this.hide();
    else this.refresh();
  }

  /** Any pointer or key input: Hazel waits until the kid pauses before showing hints. */
  input() {
    this.lastInput = performance.now();
  }

  get idleSeconds() {
    return (performance.now() - this.lastInput) / 1000;
  }

  get tourStep() {
    return HINTS.tour[this.s.tourStep] ?? null;
  }

  startTour() {
    this.s.tourStep = 0;
    this.s.tourDone = false;
    this.tourActive = true;
    this.save();
    this.hide();
    this.refresh(true);
  }

  skipTour() {
    this.s.tourDone = true;
    this.tourActive = false;
    this.save();
    this.hide();
  }

  /** Skip tour steps that are already satisfied (e.g. gardener chosen before the tour reached it). */
  advanceTour() {
    this.s.tourStep++;
    if (this.s.tourStep >= HINTS.tour.length) {
      this.s.tourDone = true;
      this.tourActive = false;
    }
    this.save();
  }

  /** Something happened in the app. */
  event(name) {
    if (this.tourActive) {
      const step = this.tourStep;
      if (step && step.until === name) {
        this.advanceTour();
        if (this.bubble?.kind === 'tour') this.hide();
        this.showDelay = 0.8;
      }
    }
    const hintFor = { shared: 'shared', grew: 'grew', night: 'night', treeRow: 'treeRow' }[name];
    if (hintFor) this.hint(hintFor);
  }

  hint(id) {
    if (this.s.seen.includes(id)) return;
    const h = HINTS.hints.find((x) => x.id === id) ?? HINTS.musicTips.find((x) => x.id === id);
    if (!h) return;
    if (this.queue.some((q) => q.id === id)) return;
    this.queue.push({ ...h, kind: 'hint' });
  }

  /** Called every frame with a little context about the garden. */
  tick(dt, ctx) {
    if (ctx.plantCount === 0) this.emptyTime += dt;
    else this.emptyTime = 0;
    if (ctx.playing) this.playTime += dt;

    if (!this.tourActive || this.s.tourStep > 1) {
      if (this.emptyTime > 20) this.hint('empty20');
    }
    if (ctx.plantCount >= 4 && ctx.distinctRows === 1) this.hint('sameRow');
    if (ctx.plantCount >= 5 && !ctx.hasMushroom && (!this.tourActive || this.tourStep?.id !== 'drums')) this.hint('noDrums');
    if (ctx.plantCount >= 48) this.hint('crowded');
    if (this.playTime > this.nextTipAt) {
      this.nextTipAt += 150;
      const tip = HINTS.musicTips.find((t) => !this.s.seen.includes(t.id));
      if (tip) this.queue.push({ ...tip, kind: 'tip' });
    }

    if (this.showDelay > 0) {
      this.showDelay -= dt;
      return;
    }
    if (!this.bubble && !this.s.hushed && !ctx.blocked) this.refresh();
  }

  refresh(force = false) {
    if (this.s.hushed || this.bubble) return;
    if (this.tourActive && this.tourStep && (force || !this.tourStep._dismissed)) {
      const step = this.tourStep;
      this.show({ ...step, kind: 'tour', index: this.s.tourStep, total: HINTS.tour.length });
      return;
    }
    if (this.queue.length && this.idleSeconds > 1.5) {
      const h = this.queue.shift();
      if (this.s.seen.includes(h.id)) return;
      this.s.seen.push(h.id);
      this.save();
      this.show(h);
    }
  }

  show(b) {
    this.bubble = { ...b, expanded: false };
    this.onShow?.(this.bubble);
  }

  hide() {
    this.bubble = null;
    this.onShow?.(null);
  }

  /** "Got it" */
  gotIt() {
    const b = this.bubble;
    this.hide();
    if (!b) return;
    if (b.kind === 'tour') {
      const step = HINTS.tour[b.index];
      if (step.until === 'ack') this.advanceTour();
      else step._dismissed = true; // wait quietly for the kid to do it
      this.showDelay = 1;
    } else {
      this.showDelay = 4;
    }
  }

  /** "Tell me more" */
  more() {
    if (!this.bubble?.more) return;
    this.bubble = { ...this.bubble, expanded: true };
    this.onShow?.(this.bubble);
  }

  /** "Ask Hazel": a small menu. */
  ask() {
    this.hide();
    const tip = HINTS.musicTips[Math.floor(Math.random() * HINTS.musicTips.length)];
    this.show({ id: 'ask', kind: 'menu', text: 'Hoo! What would you like?', tip: tip.text });
  }

  showTip(text) {
    this.hide();
    this.show({ id: 'tip', kind: 'tip', text });
  }
}

export { HINTS };
