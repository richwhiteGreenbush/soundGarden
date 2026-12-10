// Tone.js audio engine: transport (tempo + 16-step loop), one instrument per plant family, effects,
// UI sound effects, gardener step sounds, and an optional quiet nature layer. Synths only: no samples to download.
import * as Tone from 'tone';
import { GRID, PLANT_BY_ID } from '../config.js';
import { rowToMidi, midiToFreq } from './scales.js';

const dbFromLevel = (v) => (v <= 0.001 ? -Infinity : 20 * Math.log10(v));

// Chromebook-class CPUs can't keep up with Tone's default "interactive" context (tiny buffers):
// audio drops out while the transport keeps running. "playback" uses bigger buffers, and a longer
// look-ahead keeps notes on time even when a 3D frame or garbage collection blocks the main thread.
const LOOK_AHEAD = 0.12;
let contextReady = false;
function useRobustContext() {
  if (contextReady) return;
  contextReady = true;
  Tone.setContext(new Tone.Context({ latencyHint: 'playback', lookAhead: LOOK_AHEAD }));
}

export class AudioEngine {
  constructor() {
    useRobustContext();
    this.started = false;
    this.onStep = null; // (step, time) => void
    this.scale = 'major_pentatonic';
    this.root = 'C4';
    this.bpm = 96;
    this.stepSounds = true;
    this.lights = 0.3;
    this._last = {};
    this._natureLevel = 0;
  }

  /** The Tone namespace (dev/testing only). */
  get tone() {
    return Tone;
  }

  get transport() {
    return Tone.getTransport();
  }

  get ticksPerStep() {
    return this.transport.PPQ / 2; // one step = an 8th note
  }

  /** Seconds per step at the current tempo. */
  get stepDur() {
    return 30 / this.bpm;
  }

  /**
   * Call from any user gesture; safe to call often. The first call builds the instruments right away
   * (so the very first sound isn't dropped), and every call resumes the audio if the browser paused it
   * (ChromeOS suspends audio on tab switches, sleep, lid close, headphone or Bluetooth changes).
   */
  start() {
    if (!this.started) {
      this.started = true;
      this.build();
      this.transport.bpm.value = this.bpm;
      this.transport.scheduleRepeat((time) => {
        const ticks = this.transport.getTicksAtTime(time);
        const step = Math.round(ticks / this.ticksPerStep) % GRID.steps;
        this.onStep?.(step, time);
      }, '8n', 0);
      this.startNature();
      Tone.getContext().on('statechange', () => this.onStateChange?.(this.audible));
    }
    return this.resume();
  }

  /** Resume the audio if the browser suspended it. Needs a user gesture the first time. */
  resume() {
    if (Tone.getContext().state === 'running') return Promise.resolve(true);
    return Tone.start()
      .then(() => this.audible)
      .catch(() => false);
  }

  /** Is sound actually coming out (context running)? */
  get audible() {
    return Tone.getContext().state === 'running';
  }

  // Kept deliberately light (see notes/decisions.md): simple oscillator voices, capped polyphony,
  // no always-running oscillators (MetalSynth), one shared bass filter, a short reverb.
  build() {
    const dest = Tone.getDestination();
    this.limiter = new Tone.Limiter(-1).connect(dest);
    this.reverb = new Tone.Reverb({ decay: 2.2, preDelay: 0.02, wet: 0.2 }).connect(this.limiter);
    this.master = new Tone.Gain(0.85).connect(this.reverb);

    // Flowers: bell / chime (FM: two oscillators per voice, so keep the voice count modest)
    this.bell = new Tone.PolySynth(Tone.FMSynth, {
      harmonicity: 3.01,
      modulationIndex: 5,
      oscillator: { type: 'sine' },
      modulation: { type: 'sine' },
      envelope: { attack: 0.002, decay: 0.9, sustain: 0, release: 0.8 },
      modulationEnvelope: { attack: 0.002, decay: 0.3, sustain: 0, release: 0.3 },
      volume: 0,
    }).connect(this.master);
    this.bell.maxPolyphony = 16;

    // Mushrooms: drum kit (the pitch row picks the drum)
    this.kick = new Tone.MembraneSynth({
      pitchDecay: 0.035, octaves: 6,
      envelope: { attack: 0.001, decay: 0.38, sustain: 0, release: 0.1 }, volume: -6,
    }).connect(this.master);
    const snareFilter = new Tone.Filter(1800, 'highpass').connect(this.master);
    this.snare = new Tone.NoiseSynth({
      noise: { type: 'white' }, envelope: { attack: 0.001, decay: 0.15, sustain: 0 }, volume: -9,
    }).connect(snareFilter);
    this.snareBody = new Tone.MembraneSynth({
      pitchDecay: 0.01, octaves: 2, envelope: { attack: 0.001, decay: 0.12, sustain: 0 }, volume: -12,
    }).connect(this.master);
    this.wood = new Tone.MembraneSynth({
      pitchDecay: 0.006, octaves: 1.5, oscillator: { type: 'triangle' },
      envelope: { attack: 0.001, decay: 0.07, sustain: 0, release: 0.05 }, volume: -7,
    }).connect(this.master);
    // Hi-hat: filtered noise (MetalSynth runs six oscillators all the time, far too heavy for Chromebooks)
    const hatFilter = new Tone.Filter(7500, 'highpass').connect(this.master);
    this.hat = new Tone.NoiseSynth({
      noise: { type: 'white' }, envelope: { attack: 0.001, decay: 0.05, sustain: 0, release: 0.02 }, volume: -13,
    }).connect(hatFilter);

    // Trees: soft bass (simple triangle voices into one shared low-pass filter)
    const bassFilter = new Tone.Filter({ frequency: 700, type: 'lowpass', rolloff: -24, Q: 0.7 }).connect(this.master);
    this.bass = new Tone.PolySynth(Tone.Synth, {
      oscillator: { type: 'triangle' },
      envelope: { attack: 0.01, decay: 0.3, sustain: 0.55, release: 0.35 },
      volume: -3,
    }).connect(bassFilter);
    this.bass.maxPolyphony = 6;

    // Ferns: held pad chords (one oscillator per voice, soft attack)
    const padFilter = new Tone.Filter({ frequency: 1800, type: 'lowpass' }).connect(this.master);
    this.pad = new Tone.PolySynth(Tone.Synth, {
      oscillator: { type: 'triangle' },
      envelope: { attack: 0.3, decay: 0.3, sustain: 0.6, release: 1.0 },
      volume: -12,
    }).connect(padFilter);
    this.pad.maxPolyphony = 16;

    // Crystals: pluck / arpeggio sparkle
    this.pluck = new Tone.PolySynth(Tone.Synth, {
      oscillator: { type: 'triangle' },
      envelope: { attack: 0.002, decay: 0.22, sustain: 0, release: 0.2 },
      volume: -6,
    }).connect(this.master);
    this.pluck.maxPolyphony = 16;

    // UI sounds and gardener steps (quiet, on their own bus)
    this.sfxBus = new Tone.Gain(0.8).connect(this.limiter);
    this.sfxTone = new Tone.PolySynth(Tone.Synth, {
      oscillator: { type: 'sine' },
      envelope: { attack: 0.003, decay: 0.18, sustain: 0, release: 0.25 },
      volume: -16,
    }).connect(this.sfxBus);
    this.sfxTone.maxPolyphony = 12;
    this.sfxPop = new Tone.MembraneSynth({
      pitchDecay: 0.02, octaves: 3, envelope: { attack: 0.001, decay: 0.12, sustain: 0 }, volume: -14,
    }).connect(this.sfxBus);
    const stepFilter = new Tone.Filter(3000, 'bandpass').connect(this.sfxBus);
    this.sfxNoise = new Tone.NoiseSynth({
      noise: { type: 'pink' }, envelope: { attack: 0.005, decay: 0.08, sustain: 0 }, volume: -24,
    }).connect(stepFilter);
    this.stepFilter = stepFilter;
  }

  /** Mono synths can't start twice at exactly the same time, so nudge repeats forward. */
  t(key, time) {
    const last = this._last[key] ?? -1;
    if (time <= last) time = last + 0.003;
    this._last[key] = time;
    return time;
  }

  midi(row) {
    return rowToMidi(row, this.scale, this.root);
  }

  /** Play one plant at an audio time. Growth stage adds layers. */
  playPlant(plant, time, vel = 1, drumHits) {
    const type = PLANT_BY_ID[plant.type];
    if (!type) return;
    const sd = this.stepDur;
    const stage = plant.stage ?? 1;
    const row = plant.row;
    switch (type.family) {
      case 'flower': {
        const n = this.midi(row);
        this.bell.triggerAttackRelease(midiToFreq(n), sd * 1.5, time, 0.85 * vel);
        if (stage >= 2) this.bell.triggerAttackRelease(midiToFreq(n + 12), sd, time, 0.22 * vel);
        if (stage >= 3) this.bell.triggerAttackRelease(midiToFreq(n), sd, time + sd * 1.5, 0.25 * vel); // echo
        break;
      }
      case 'mushroom': {
        const drum = row <= 1 ? 'kick' : row <= 3 ? 'snare' : row <= 5 ? 'wood' : 'hat';
        if (drumHits) {
          // one hit per drum per step (keep the loudest)
          const key = drum + (drum === 'wood' ? row : '');
          drumHits[key] = Math.max(drumHits[key] ?? 0, vel);
          drumHits[key + ':row'] = row;
          drumHits[key + ':stage'] = Math.max(drumHits[key + ':stage'] ?? 1, stage);
        } else {
          this.drum(drum, row, time, vel, stage);
        }
        break;
      }
      case 'tree': {
        const n = this.midi(Math.min(row, 4)) - 24;
        this.bass.triggerAttackRelease(midiToFreq(n), sd * 1.8, time, 0.8 * vel);
        if (stage >= 2) this.bass.triggerAttackRelease(midiToFreq(n + 12), sd * 0.9, time, 0.25 * vel);
        if (stage >= 3) this.bass.triggerAttackRelease(midiToFreq(n + 7), sd * 0.5, time + sd * 0.5, 0.35 * vel);
        break;
      }
      case 'fern': {
        const chord = [this.midi(row) - 12, this.midi(row + 2) - 12, this.midi(row + 4) - 12];
        if (stage >= 2) chord.push(this.midi(row));
        this.pad.triggerAttackRelease(chord.map(midiToFreq), sd * 3.5, time, 0.45 * vel);
        if (stage >= 3) this.pluck.triggerAttackRelease(midiToFreq(this.midi(row + 4)), sd * 0.5, time + sd, 0.2 * vel);
        break;
      }
      case 'crystal': {
        const notes = [this.midi(row) + 12];
        if (stage >= 2) notes.push(this.midi(row + 2) + 12);
        if (stage >= 3) notes.push(this.midi(row + 4) + 12);
        notes.forEach((n, i) => this.pluck.triggerAttackRelease(midiToFreq(n), sd * 0.4, time + (i * sd) / 4, 0.6 * vel));
        break;
      }
    }
  }

  /** Flush the per-step drum hits gathered by playPlant. */
  playDrums(drumHits, time) {
    for (const key of Object.keys(drumHits)) {
      if (key.includes(':')) continue;
      const drum = key.startsWith('wood') ? 'wood' : key;
      this.drum(drum, drumHits[key + ':row'], time, drumHits[key], drumHits[key + ':stage']);
    }
  }

  drum(drum, row, time, vel = 1, stage = 1) {
    const sd = this.stepDur;
    const hit = (t, v) => {
      switch (drum) {
        case 'kick':
          this.kick.triggerAttackRelease(row === 0 ? 'C1' : 'E1', '8n', this.t('kick', t), v);
          break;
        case 'snare':
          this.snare.triggerAttackRelease('16n', this.t('snare', t), v * (row === 3 ? 1 : 0.75));
          this.snareBody.triggerAttackRelease(row === 3 ? 'A2' : 'G2', '16n', this.t('snareBody', t), v * 0.8);
          break;
        case 'wood':
          this.wood.triggerAttackRelease(row === 4 ? 'G4' : 'D5', '32n', this.t('wood', t), v);
          break;
        case 'hat':
          this.hat.envelope.decay = row === 7 ? 0.18 : 0.05; // row 7 is an open hat
          this.hat.triggerAttackRelease('32n', this.t('hat', t), v * 0.9);
          break;
      }
    };
    hit(time, vel);
    if (stage >= 2) hit(time + sd * 0.5, vel * 0.35); // ghost note
    if (stage >= 3) hit(time + sd * 0.75, vel * 0.25);
  }

  /** Short preview of a plant (when planting or moving), outside the transport. */
  preview(plant) {
    if (!this.started) return;
    const time = Tone.now() + 0.03;
    this.playPlant({ ...plant, stage: 1 }, time, 0.8);
  }

  // ---- transport ----
  play() {
    const resumed = this.start();
    if (this.transport.state !== 'started') this.transport.start('+0.05');
    return resumed;
  }
  pause() {
    if (this.started) this.transport.pause();
  }
  stop() {
    if (this.started) this.transport.stop();
  }
  get playing() {
    return this.started && this.transport.state === 'started';
  }
  setTempo(bpm) {
    this.bpm = bpm;
    if (this.started) this.transport.bpm.rampTo(bpm, 0.1);
  }
  /** Continuous position in steps for visuals, measured at the moment that's being heard. */
  stepPosition() {
    if (!this.playing) return null;
    return this.transport.getTicksAtTime(Tone.immediate()) / this.ticksPerStep;
  }

  setVolume(v) {
    const d = Tone.getDestination();
    d.volume.rampTo(dbFromLevel(v) === -Infinity ? -80 : dbFromLevel(v), 0.05);
  }

  /** 0 = dusk, 1 = night: night adds reverb. */
  setLights(lights) {
    this.lights = lights;
    if (this.reverb) this.reverb.wet.rampTo(0.16 + lights * 0.3, 0.3);
  }

  // ---- UI sound effects ----
  pop() {
    if (!this.started) return;
    const t = Tone.now() + 0.01;
    this.sfxPop.triggerAttackRelease('C5', '32n', this.t('pop', t), 0.8);
  }
  prune() {
    if (!this.started) return;
    const t = Tone.now() + 0.01;
    this.sfxTone.triggerAttackRelease('G5', 0.06, t, 0.4);
    this.sfxTone.triggerAttackRelease('C5', 0.08, t + 0.07, 0.35);
  }
  chime() {
    if (!this.started) return;
    const t = Tone.now() + 0.01;
    this.sfxTone.triggerAttackRelease('E6', 0.3, t, 0.25);
    this.sfxTone.triggerAttackRelease('B6', 0.4, t + 0.09, 0.2);
  }
  sparkle() {
    if (!this.started) return;
    const t = Tone.now() + 0.01;
    ['C6', 'E6', 'G6'].forEach((n, i) => this.sfxTone.triggerAttackRelease(n, 0.12, t + i * 0.06, 0.18));
  }
  cheer() {
    if (!this.started) return;
    const t = Tone.now() + 0.01;
    ['C5', 'E5', 'G5', 'C6'].forEach((n, i) => this.sfxTone.triggerAttackRelease(n, 0.15, t + i * 0.08, 0.25));
  }

  /** A very quiet step sound for the gardener, played on the beat. */
  step(kind, time, { force = false } = {}) {
    if (!this.started || (!this.stepSounds && !force)) return;
    time = time ?? Tone.now() + 0.02;
    const v = 0.35;
    const tone = (note, dur, vel = v, dt = 0) => this.sfxTone.triggerAttackRelease(note, dur, time + dt, vel * 0.5);
    const noise = (freq, vel = v) => {
      this.stepFilter.frequency.setValueAtTime(freq, time);
      this.sfxNoise.triggerAttackRelease('32n', this.t('stepNoise', time), vel);
    };
    switch (kind) {
      case 'plip': tone('A6', 0.04); tone('E6', 0.05, v, 0.03); break;
      case 'tambourine': noise(7000); break;
      case 'woodblock': this.sfxPop.triggerAttackRelease('G5', '64n', this.t('pop', time), v * 0.6); break;
      case 'bell': tone('E6', 0.15, v * 0.7); break;
      case 'boing': this.sfxPop.triggerAttackRelease('C4', '32n', this.t('pop', time), v * 0.7); break;
      case 'pluck': tone('G4', 0.06); break;
      case 'chime': tone('B6', 0.12, v * 0.6); break;
      case 'zip': tone('C6', 0.03); tone('G6', 0.03, v, 0.025); break;
      case 'flutter': noise(2500, v * 0.6); break;
      case 'whoosh': noise(900, v * 0.8); break;
    }
  }

  // ---- nature layer: soft wind + night crickets ----
  startNature() {
    this.natureGain = new Tone.Gain(0).connect(this.limiter);
    const windFilter = new Tone.Filter(380, 'lowpass').connect(this.natureGain);
    this.wind = new Tone.Noise('pink').connect(windFilter);
    this.wind.volume.value = -30;
    this.windLfo = new Tone.LFO(0.07, 220, 620).connect(windFilter.frequency);
    // the wind only runs while nature sounds are turned up (a noise source costs CPU even when silent)
    this.cricket = new Tone.Synth({
      oscillator: { type: 'sine' },
      envelope: { attack: 0.005, decay: 0.03, sustain: 0, release: 0.02 },
      volume: -30,
    }).connect(this.natureGain);
    this._cricketTimer = setInterval(() => {
      if (this.lights < 0.45 || this._natureLevel <= 0 || Math.random() > 0.55) return;
      const t0 = Tone.now() + 0.05;
      for (let k = 0; k < 3; k++) this.cricket.triggerAttackRelease(4300 + Math.random() * 300, 0.025, t0 + k * 0.06, 0.4 * this.lights);
    }, 700);
    this.setNature(this._natureLevel);
  }

  setNature(level) {
    this._natureLevel = level;
    if (!this.natureGain) return;
    this.natureGain.gain.rampTo(level * 0.9, 0.2);
    const on = level > 0.001;
    if (on && this.wind.state !== 'started') {
      this.wind.start();
      this.windLfo.start();
    } else if (!on && this.wind.state === 'started') {
      this.wind.stop('+0.3');
      this.windLfo.stop('+0.3');
    }
  }
}
