/**
 * audio.js — Web Audio API synthesized sound effects
 *
 * No external sound files required!
 * Each jutsu gets a procedurally generated audio signature.
 */

"use strict";

let audioCtx = null;

function getAudioCtx() {
  if (!audioCtx) {
    audioCtx = new (window.AudioContext || window.webkitAudioContext)();
  }
  // Resume if suspended (browser autoplay policy)
  if (audioCtx.state === "suspended") audioCtx.resume();
  return audioCtx;
}

/**
 * playJutsuSound(gesture)
 * Synthesizes a unique sound for each jutsu.
 */
function playJutsuSound(gesture) {
  try {
    switch (gesture) {
      case "rasengan":  playRasengSound(); break;
      case "chidori":   playChidoriSound(); break;
      case "fireball":  playFireSound();    break;
    }
  } catch (e) {
    // Audio may be blocked — silent fail
    console.warn("Audio playback skipped:", e.message);
  }
}

// ── ① Rasengan — deep whoosh + swirling whine ─────────────────────────────
function playRasengSound() {
  const ac = getAudioCtx();
  const t  = ac.currentTime;

  // Low drone
  const osc1 = ac.createOscillator();
  const gain1 = ac.createGain();
  osc1.type = "sine";
  osc1.frequency.setValueAtTime(80, t);
  osc1.frequency.linearRampToValueAtTime(120, t + 0.8);
  gain1.gain.setValueAtTime(0, t);
  gain1.gain.linearRampToValueAtTime(0.4, t + 0.2);
  gain1.gain.linearRampToValueAtTime(0, t + 1.2);
  osc1.connect(gain1); gain1.connect(ac.destination);
  osc1.start(t); osc1.stop(t + 1.2);

  // High spin whine
  const osc2 = ac.createOscillator();
  const gain2 = ac.createGain();
  osc2.type = "sawtooth";
  osc2.frequency.setValueAtTime(400, t);
  osc2.frequency.linearRampToValueAtTime(800, t + 0.6);
  osc2.frequency.linearRampToValueAtTime(600, t + 1.0);

  const filter = ac.createBiquadFilter();
  filter.type = "bandpass";
  filter.frequency.setValueAtTime(600, t);
  filter.Q.value = 4;

  gain2.gain.setValueAtTime(0, t);
  gain2.gain.linearRampToValueAtTime(0.15, t + 0.3);
  gain2.gain.linearRampToValueAtTime(0, t + 1.1);

  osc2.connect(filter); filter.connect(gain2); gain2.connect(ac.destination);
  osc2.start(t); osc2.stop(t + 1.2);

  // Water/air noise burst
  playNoise(ac, t, 1.0, 0.08, "bandpass", 300, 2);
}

// ── ② Chidori — crackling electric burst ──────────────────────────────────
function playChidoriSound() {
  const ac = getAudioCtx();
  const t  = ac.currentTime;

  // Initial crack
  playNoise(ac, t, 0.08, 0.4, "highpass", 3000, 1);

  // Sustained electric crackle
  for (let i = 0; i < 8; i++) {
    const delay = 0.08 + i * 0.06;
    playNoise(ac, t + delay, 0.04, 0.12, "bandpass", 2000 + Math.random()*1000, 4);
  }

  // High-pitched sustained hum
  const osc = ac.createOscillator();
  const gain = ac.createGain();
  osc.type = "square";
  osc.frequency.setValueAtTime(1200, t + 0.05);
  osc.frequency.setValueAtTime(900,  t + 0.3);
  osc.frequency.setValueAtTime(1100, t + 0.5);
  gain.gain.setValueAtTime(0, t);
  gain.gain.linearRampToValueAtTime(0.06, t + 0.1);
  gain.gain.linearRampToValueAtTime(0, t + 0.8);

  const filt = ac.createBiquadFilter();
  filt.type = "highpass"; filt.frequency.value = 800;
  osc.connect(filt); filt.connect(gain); gain.connect(ac.destination);
  osc.start(t); osc.stop(t + 0.9);
}

// ── ③ Fireball — deep boom + roar ─────────────────────────────────────────
function playFireSound() {
  const ac = getAudioCtx();
  const t  = ac.currentTime;

  // Initial deep boom
  const osc = ac.createOscillator();
  const gain = ac.createGain();
  osc.type = "sine";
  osc.frequency.setValueAtTime(120, t);
  osc.frequency.exponentialRampToValueAtTime(40, t + 0.5);
  gain.gain.setValueAtTime(0.6, t);
  gain.gain.exponentialRampToValueAtTime(0.001, t + 0.6);
  osc.connect(gain); gain.connect(ac.destination);
  osc.start(t); osc.stop(t + 0.6);

  // Fire roar (filtered noise)
  playNoise(ac, t + 0.1, 0.9, 0.25, "lowpass", 800, 0.5);
  playNoise(ac, t + 0.3, 0.6, 0.18, "bandpass", 300, 1);

  // Crackle pops
  for (let i = 0; i < 5; i++) {
    playNoise(ac, t + 0.1 + i * 0.12, 0.05, 0.3, "highpass", 1500, 2);
  }
}

// ── Noise utility ──────────────────────────────────────────────────────────
function playNoise(ac, startTime, duration, volume, filterType, filterFreq, Q) {
  const bufSize  = Math.floor(ac.sampleRate * duration);
  const buffer   = ac.createBuffer(1, bufSize, ac.sampleRate);
  const data     = buffer.getChannelData(0);
  for (let i = 0; i < bufSize; i++) data[i] = Math.random() * 2 - 1;

  const source = ac.createBufferSource();
  source.buffer = buffer;

  const filter = ac.createBiquadFilter();
  filter.type            = filterType;
  filter.frequency.value = filterFreq;
  filter.Q.value         = Q;

  const gain = ac.createGain();
  gain.gain.setValueAtTime(volume, startTime);
  gain.gain.linearRampToValueAtTime(0, startTime + duration);

  source.connect(filter);
  filter.connect(gain);
  gain.connect(ac.destination);
  source.start(startTime);
  source.stop(startTime + duration + 0.01);
}
