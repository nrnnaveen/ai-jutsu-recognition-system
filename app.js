/**
 * app.js — Main controller
 * Handles: SSE stream, gesture updates, UI state, FPS counter
 */

"use strict";

// ── State ──────────────────────────────────────────────────────────────────
const state = {
  streaming: false,
  eventSource: null,
  currentGesture: null,
  lastGesture: null,
  totalCasts: 0,
  streak: 0,
  lastHandPos: null,
  frameCount: 0,
  fpsTs: performance.now(),
};

// Jutsu metadata
const JUTSU_META = {
  rasengan: {
    name: "Wind Style: Rasengan",
    desc: "A spinning sphere of compressed chakra — open your palm!",
    color: "#00d4ff",
    icon: "🌀",
    bodyClass: "active-rasengan",
  },
  chidori: {
    name: "Lightning Style: Chidori",
    desc: "One thousand chirping birds — two fingers forward!",
    color: "#ffe600",
    icon: "⚡",
    bodyClass: "active-chidori",
  },
  fireball: {
    name: "Fire Style: Fireball Jutsu",
    desc: "A great inferno expelled from the lungs — make a fist!",
    color: "#ff5500",
    icon: "🔥",
    bodyClass: "active-fireball",
  },
};

// ── DOM refs ───────────────────────────────────────────────────────────────
const videoStream   = document.getElementById("videoStream");
const effectCanvas  = document.getElementById("effectCanvas");
const idleScreen    = document.getElementById("idleScreen");
const jutsuName     = document.getElementById("jutsuName");
const jutsuDesc     = document.getElementById("jutsuDesc");
const jutsuEnergy   = document.getElementById("jutsuEnergy");
const gestureBadge  = document.getElementById("gestureBadge");
const gestureBadgeIcon = document.getElementById("gestureBadgeIcon");
const gestureBadgeName = document.getElementById("gestureBadgeName");
const fpsDisplay    = document.getElementById("fpsDisplay");
const btnStart      = document.getElementById("btnStart");
const btnStop       = document.getElementById("btnStop");
const statTotal     = document.getElementById("statTotal");
const statLast      = document.getElementById("statLast");
const statStreak    = document.getElementById("statStreak");

// ── Camera Controls ────────────────────────────────────────────────────────

async function startCamera() {
  btnStart.disabled = true;
  btnStart.textContent = "⏳ Starting…";

  try {
    const res = await fetch("/api/start_camera", { method: "POST" });
    const data = await res.json();

    if (data.status === "started" || data.status === "already_running") {
      state.streaming = true;
      idleScreen.style.opacity = "0";
      setTimeout(() => { idleScreen.style.display = "none"; }, 400);

      btnStop.disabled = false;
      btnStart.disabled = true;
      btnStart.textContent = "▶ Start Camera";

      // Connect SSE stream
      connectStream();
    }
  } catch (e) {
    console.error("Start camera failed:", e);
    btnStart.disabled = false;
    btnStart.textContent = "▶ Start Camera";
  }
}

async function stopCamera() {
  state.streaming = false;

  if (state.eventSource) {
    state.eventSource.close();
    state.eventSource = null;
  }

  await fetch("/api/stop_camera", { method: "POST" });

  videoStream.src = "";
  idleScreen.style.display = "flex";
  idleScreen.style.opacity = "1";
  gestureBadge.style.display = "none";

  btnStart.disabled = false;
  btnStop.disabled = true;

  clearGestureUI();
  clearEffects();
  fpsDisplay.textContent = "-- FPS";
}

// ── SSE Stream ─────────────────────────────────────────────────────────────

function connectStream() {
  if (state.eventSource) state.eventSource.close();

  state.eventSource = new EventSource("/api/video_feed");

  state.eventSource.onmessage = (event) => {
    const data = JSON.parse(event.data);

    // Update video frame
    if (data.frame) {
      videoStream.src = "data:image/jpeg;base64," + data.frame;
    }

    // Store hand position for effects overlay
    if (data.hands && data.hands.length > 0) {
      state.lastHandPos = data.hands[0];
    } else {
      state.lastHandPos = null;
    }

    // Process gesture
    if (data.gesture) {
      onGestureDetected(data.gesture);
    } else if (!data.gesture && state.currentGesture) {
      // Gesture lost — keep showing for 1.5s then fade
      if (!state._gestureFadeTimer) {
        state._gestureFadeTimer = setTimeout(() => {
          clearGestureUI();
          state._gestureFadeTimer = null;
        }, 1500);
      }
    }

    // FPS counter
    state.frameCount++;
    const now = performance.now();
    if (now - state.fpsTs >= 1000) {
      fpsDisplay.textContent = `${state.frameCount} FPS`;
      state.frameCount = 0;
      state.fpsTs = now;
    }
  };

  state.eventSource.onerror = () => {
    if (state.streaming) {
      // Auto-reconnect after 1s
      setTimeout(connectStream, 1000);
    }
  };
}

// ── Gesture Handling ───────────────────────────────────────────────────────

function onGestureDetected(gesture) {
  // Clear pending fade
  if (state._gestureFadeTimer) {
    clearTimeout(state._gestureFadeTimer);
    state._gestureFadeTimer = null;
  }

  if (gesture === state.currentGesture) return;  // already active

  const meta = JUTSU_META[gesture];
  if (!meta) return;

  // Track last & current
  state.lastGesture = state.currentGesture;
  state.currentGesture = gesture;

  // Stats
  state.totalCasts++;
  if (state.lastGesture === gesture) state.streak++;
  else state.streak = 1;

  statTotal.textContent  = state.totalCasts;
  statLast.textContent   = meta.icon;
  statStreak.textContent = state.streak;

  // Update jutsu display
  updateJutsuUI(gesture, meta);

  // Trigger canvas effect
  triggerEffect(gesture, state.lastHandPos);

  // Play sound
  playJutsuSound(gesture);

  // Highlight guide
  highlightGuide(gesture);
}

function updateJutsuUI(gesture, meta) {
  // Clear old body classes
  Object.values(JUTSU_META).forEach(m =>
    document.body.classList.remove(m.bodyClass)
  );
  document.body.classList.add(meta.bodyClass);

  jutsuName.textContent  = meta.name;
  jutsuName.style.color  = meta.color;
  jutsuDesc.textContent  = meta.desc;

  jutsuEnergy.style.background = `linear-gradient(90deg, ${meta.color}, transparent)`;
  jutsuEnergy.style.boxShadow  = `0 0 10px ${meta.color}`;

  // Badge
  gestureBadge.style.display = "flex";
  gestureBadge.style.borderColor = meta.color + "66";
  gestureBadge.style.color = meta.color;
  gestureBadgeIcon.textContent = meta.icon;
  gestureBadgeName.textContent = meta.name.split(":")[1]?.trim() || gesture;
}

function clearGestureUI() {
  state.currentGesture = null;
  jutsuName.textContent = "Awaiting Hand Sign…";
  jutsuName.style.color = "";
  jutsuDesc.textContent = "Show a hand sign to the camera";
  jutsuEnergy.style.background = "";
  jutsuEnergy.style.boxShadow  = "";
  gestureBadge.style.display = "none";
  Object.values(JUTSU_META).forEach(m =>
    document.body.classList.remove(m.bodyClass)
  );
  // Reset guide fills
  ["rasengan","chidori","fireball"].forEach(g => {
    document.getElementById("fill-" + g).style.width = "0%";
    document.getElementById("guide-" + g).classList.remove("active-guide");
  });
}

function highlightGuide(gesture) {
  ["rasengan","chidori","fireball"].forEach(g => {
    const fill  = document.getElementById("fill-" + g);
    const item  = document.getElementById("guide-" + g);
    if (g === gesture) {
      fill.style.width = "100%";
      item.classList.add("active-guide");
    } else {
      fill.style.width = "0%";
      item.classList.remove("active-guide");
    }
  });
}

// Expose to HTML onclick
window.startCamera = startCamera;
window.stopCamera  = stopCamera;
