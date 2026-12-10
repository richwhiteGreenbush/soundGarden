// Tone.Draw hooks: run a visual callback at the moment an audio event is heard,
// so bounces and glows line up with the sound instead of the (earlier) scheduling time.
import * as Tone from 'tone';

export function drawAt(time, fn) {
  Tone.getDraw().schedule(fn, time);
}
