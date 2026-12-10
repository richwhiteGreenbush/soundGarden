// Scale lock + row-to-pitch mapping. Default is major pentatonic, so any garden sounds pleasant.
export const SCALES = {
  major_pentatonic: { label: 'Major pentatonic', steps: [0, 2, 4, 7, 9], locked: false },
  minor_pentatonic: { label: 'Minor pentatonic', steps: [0, 3, 5, 7, 10], locked: true },
  blues: { label: 'Blues', steps: [0, 3, 5, 6, 7, 10], locked: true },
  dorian: { label: 'Dorian', steps: [0, 2, 3, 5, 7, 9, 10], locked: true },
};

const NAMES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];

export function noteToMidi(name) {
  const m = /^([A-G]#?)(-?\d)$/.exec(name);
  if (!m) return 60;
  return NAMES.indexOf(m[1]) + (Number(m[2]) + 1) * 12;
}

export function midiToName(midi, withOctave = true) {
  const n = NAMES[((midi % 12) + 12) % 12];
  return withOctave ? n + (Math.floor(midi / 12) - 1) : n;
}

export function midiToFreq(m) {
  return 440 * Math.pow(2, (m - 69) / 12);
}

/** Row 0 is the root; each row up is the next note of the scale. */
export function rowToMidi(row, scale = 'major_pentatonic', root = 'C4') {
  const steps = (SCALES[scale] ?? SCALES.major_pentatonic).steps;
  const oct = Math.floor(row / steps.length);
  return noteToMidi(root) + oct * 12 + steps[((row % steps.length) + steps.length) % steps.length];
}

export function rowNames(rows, scale, root) {
  return Array.from({ length: rows }, (_, r) => midiToName(rowToMidi(r, scale, root), false));
}
