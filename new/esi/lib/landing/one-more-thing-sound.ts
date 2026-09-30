import type { OmtCue } from "@/lib/landing/one-more-thing";

type Tone = {
  type: OscillatorType;
  from: number;
  to: number;
  at: number;
  dur: number;
  gain: number;
  lowpass?: number;
};

function tone(ctx: AudioContext, out: AudioNode, t: Tone) {
  const osc = ctx.createOscillator();
  osc.type = t.type;
  osc.frequency.setValueAtTime(t.from, t.at);
  osc.frequency.exponentialRampToValueAtTime(t.to, t.at + t.dur);

  const env = ctx.createGain();
  env.gain.setValueAtTime(0.0001, t.at);
  env.gain.exponentialRampToValueAtTime(t.gain, t.at + 0.02);
  env.gain.exponentialRampToValueAtTime(0.0001, t.at + t.dur);

  let node: AudioNode = osc;
  if (t.lowpass) {
    const filter = ctx.createBiquadFilter();
    filter.type = "lowpass";
    filter.frequency.value = t.lowpass;
    osc.connect(filter);
    node = filter;
  }
  node.connect(env);
  env.connect(out);
  osc.start(t.at);
  osc.stop(t.at + t.dur + 0.05);
}

function noise(ctx: AudioContext, out: AudioNode, at: number, dur: number, gain: number, band: number) {
  const buffer = ctx.createBuffer(1, Math.ceil(ctx.sampleRate * dur), ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;

  const src = ctx.createBufferSource();
  src.buffer = buffer;
  const filter = ctx.createBiquadFilter();
  filter.type = "bandpass";
  filter.frequency.value = band;
  const env = ctx.createGain();
  env.gain.setValueAtTime(gain, at);
  env.gain.exponentialRampToValueAtTime(0.0001, at + dur);

  src.connect(filter);
  filter.connect(env);
  env.connect(out);
  src.start(at);
  src.stop(at + dur);
}

/** Quiet synthesized cues under the voices. No files to ship. `level` ducks them under speech. */
export function playOmtCue(ctx: AudioContext, cue: OmtCue, level = 1) {
  const t = ctx.currentTime + 0.01;
  const out = ctx.createGain();
  out.gain.value = 0.45 * level;
  out.connect(ctx.destination);

  switch (cue) {
    case "wake":
      tone(ctx, out, { type: "sine", from: 784, to: 783, at: t, dur: 0.9, gain: 0.05 });
      tone(ctx, out, { type: "sine", from: 1175, to: 1174, at: t + 0.12, dur: 1, gain: 0.04 });
      break;
    case "agree":
      tone(ctx, out, { type: "sine", from: 659, to: 658, at: t, dur: 0.4, gain: 0.04 });
      tone(ctx, out, { type: "sine", from: 988, to: 987, at: t + 0.09, dur: 0.5, gain: 0.03 });
      break;
    case "fail":
      tone(ctx, out, { type: "sine", from: 180, to: 70, at: t, dur: 0.45, gain: 0.07 });
      noise(ctx, out, t, 0.12, 0.03, 600);
      break;
    case "pin":
      tone(ctx, out, { type: "sine", from: 1320, to: 1319, at: t, dur: 0.35, gain: 0.05 });
      noise(ctx, out, t, 0.025, 0.04, 4000);
      break;
    case "rewind":
      tone(ctx, out, { type: "sawtooth", from: 1400, to: 160, at: t, dur: 0.5, gain: 0.025, lowpass: 1800 });
      break;
    case "branch":
      tone(ctx, out, { type: "triangle", from: 392, to: 784, at: t, dur: 0.35, gain: 0.05 });
      tone(ctx, out, { type: "triangle", from: 587, to: 1175, at: t + 0.12, dur: 0.4, gain: 0.04 });
      break;
    case "tool":
      tone(ctx, out, { type: "sine", from: 200, to: 90, at: t, dur: 0.22, gain: 0.09 });
      noise(ctx, out, t, 0.03, 0.04, 3000);
      break;
  }
}
