// Alpine store for the HTML overlay: seed tray, transport, lights, settings, share panel,
// gardener picker card and Hazel's bubble. `app` is the bridge into the 3D scene and audio (see main.js).
import Alpine from 'alpinejs';
import { FAMILIES, PLANT_TYPES } from '../config.js';
import { GARDENERS } from '../data/gardeners.js';
import { randomTitle, cleanTitle } from '../garden/state.js';

const PREFS_KEY = 'soundgarden.prefs.v1';

function loadPrefs() {
  try {
    return JSON.parse(localStorage.getItem(PREFS_KEY) || '{}');
  } catch {
    return {};
  }
}

export function createStore(app) {
  const prefs = loadPrefs();
  const store = {
    loading: true,
    loadingText: 'Planting the garden…',
    error: '',

    playing: false,
    tempo: 96,
    lights: 30,
    volume: prefs.volume ?? 80,
    nature: prefs.nature ?? 0,
    stepSounds: prefs.stepSounds ?? true,
    calm: prefs.calm ?? false,
    showFps: prefs.showFps ?? false,
    hushed: false,
    fps: 0,
    beat: false,
    settingsOpen: false,

    tool: 'plant',
    seed: 'tulip',
    families: Object.values(FAMILIES),
    plantTypes: PLANT_TYPES,
    thumbs: {},
    plantCount: 0,
    canUndo: false,
    canRedo: false,
    keyboardHelp: false,

    pickerOpen: false,
    pickerIndex: 0,
    gardeners: GARDENERS,
    gardenerId: 'pip_sprout',

    hasBackup: false,
    restoreBackup() {
      app.restoreBackup();
      this.settingsOpen = false;
    },

    shareOpen: false,
    shareLink: '',
    title: '',
    maker: '',
    copied: false,

    bubble: null,
    toastText: '',
    _toastTimer: null,

    // ---- derived ----
    seedsOf(familyId) {
      return this.plantTypes.filter((p) => p.family === familyId);
    },
    get pickerGardener() {
      return this.gardeners[this.pickerIndex];
    },
    get currentGardener() {
      return this.gardeners.find((g) => g.id === this.gardenerId);
    },

    // ---- actions ----
    savePrefs() {
      localStorage.setItem(PREFS_KEY, JSON.stringify({
        volume: this.volume, nature: this.nature, stepSounds: this.stepSounds, calm: this.calm, showFps: this.showFps,
      }));
    },
    togglePlay() {
      app.togglePlay();
    },
    stop() {
      app.stop();
    },
    setTempo(v) {
      this.tempo = Number(v);
      app.setTempo(this.tempo);
    },
    setLights(v) {
      this.lights = Number(v);
      app.setLights(this.lights / 100);
    },
    setVolume(v) {
      this.volume = Number(v);
      app.setVolume(this.volume / 100);
      this.savePrefs();
    },
    setNature(v) {
      this.nature = Number(v);
      app.setNature(this.nature / 100);
      this.savePrefs();
    },
    setStepSounds(on) {
      this.stepSounds = on;
      app.setStepSounds(on);
      this.savePrefs();
    },
    setCalm(on) {
      this.calm = on;
      app.setCalm(on);
      this.savePrefs();
    },
    setShowFps(on) {
      this.showFps = on;
      this.savePrefs();
    },
    setHushed(on) {
      this.hushed = on;
      app.setHushed(on);
    },
    selectSeed(id) {
      this.seed = id;
      this.tool = 'plant';
      app.toolChanged();
      app.seedPicked(id);
    },
    selectTool(tool) {
      this.tool = tool;
      app.toolChanged();
    },
    undo() {
      app.undo();
    },
    redo() {
      app.redo();
    },
    clearGarden() {
      if (this.plantCount === 0) return;
      if (confirm('Clear every plant from the garden? (You can undo this.)')) app.clear();
    },
    toast(text) {
      this.toastText = text;
      clearTimeout(this._toastTimer);
      this._toastTimer = setTimeout(() => (this.toastText = ''), 2600);
    },

    // gardener picker
    openPicker() {
      app.openPicker();
    },
    closePicker() {
      app.closePicker();
    },
    pickerPrev() {
      app.pickerStep(-1);
    },
    pickerNext() {
      app.pickerStep(1);
    },
    choose() {
      app.chooseGardener();
    },
    previewStep() {
      app.previewStep(this.pickerGardener.step);
    },

    // share
    openShare() {
      this.title = app.garden.data.name;
      this.maker = app.garden.data.maker;
      this.copied = false;
      this.shareLink = app.shareLink();
      this.shareOpen = true;
    },
    funTitle() {
      this.title = randomTitle();
      this.updateTitle();
    },
    updateTitle() {
      app.garden.set('name', cleanTitle(this.title));
      this.shareLink = app.shareLink();
    },
    async copyLink() {
      this.updateTitle();
      this.title = app.garden.data.name;
      try {
        await navigator.clipboard.writeText(this.shareLink);
        this.copied = true;
      } catch {
        const el = document.getElementById('share-link');
        el?.select();
        this.copied = document.execCommand?.('copy') ?? false;
      }
      app.shared();
    },

    // hazel
    gotIt() {
      app.tutor.gotIt();
    },
    tellMore() {
      app.tutor.more();
    },
    askHazel() {
      if (this.hushed) this.setHushed(false);
      app.tutor.ask();
    },
    replayTour() {
      app.tutor.startTour();
    },
    skipTour() {
      app.tutor.skipTour();
    },
    musicTip() {
      app.tutor.showTip(this.bubble?.tip ?? 'Did you know? Music is just sounds and silences in a pattern.');
    },
    closeBubble() {
      app.tutor.hide();
    },
  };
  Alpine.store('sg', store);
  return Alpine.store('sg');
}

export function startUI() {
  window.Alpine = Alpine;
  Alpine.start();
}
