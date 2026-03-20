"""
gesture_detector.py
───────────────────
Rule-based gesture classifier using MediaPipe 21-landmark model.

Landmark indices reference:
  0  = Wrist
  1-4  = Thumb  (1=CMC, 2=MCP, 3=IP, 4=TIP)
  5-8  = Index  (5=MCP, 6=PIP, 7=DIP, 8=TIP)
  9-12 = Middle (9=MCP,10=PIP,11=DIP,12=TIP)
 13-16 = Ring   (13=MCP,14=PIP,15=DIP,16=TIP)
 17-20 = Pinky  (17=MCP,18=PIP,19=DIP,20=TIP)
"""

import math
import time
from collections import deque


class GestureDetector:
    """
    Classifies a hand pose into one of:
      • "rasengan"  – open palm / circular cup shape
      • "chidori"   – index + middle finger extended (2-finger point)
      • "fireball"  – closed fist
      • None        – unknown / transitional
    """

    # How many consecutive matching frames before we commit to a gesture
    CONFIRM_FRAMES = 4
    # Minimum seconds between gesture activations (prevents spam)
    COOLDOWN = 1.5

    def __init__(self):
        self._history = deque(maxlen=self.CONFIRM_FRAMES)
        self._last_triggered = {}       # gesture → last trigger timestamp
        self._last_confirmed = None

    def reset(self):
        self._history.clear()
        self._last_triggered = {}
        self._last_confirmed = None

    # ─── Public API ──────────────────────────────────────────────────────────

    def classify(self, landmarks, frame_w: int, frame_h: int) -> str | None:
        """
        Given MediaPipe landmarks, return active gesture name or None.
        Applies temporal smoothing + cooldown before emitting.
        """
        raw = self._raw_classify(landmarks)
        self._history.append(raw)

        # Commit only if last N frames all agree
        if len(self._history) == self.CONFIRM_FRAMES:
            counts = {}
            for g in self._history:
                counts[g] = counts.get(g, 0) + 1
            majority = max(counts, key=counts.get)
            if counts[majority] >= self.CONFIRM_FRAMES - 1 and majority:
                return self._gate_cooldown(majority)

        return self._last_confirmed

    # ─── Internal helpers ─────────────────────────────────────────────────────

    def _gate_cooldown(self, gesture: str) -> str | None:
        """Suppress re-trigger within COOLDOWN seconds."""
        now = time.time()
        last = self._last_triggered.get(gesture, 0)
        if now - last >= self.COOLDOWN:
            self._last_triggered[gesture] = now
            self._last_confirmed = gesture
        return self._last_confirmed

    def _raw_classify(self, lm) -> str | None:
        """
        Stateless single-frame classifier.
        Returns gesture name or None.
        """
        fingers_up = self._fingers_extended(lm)
        num_up = sum(fingers_up)

        # ── Fireball: Closed fist (0 or 1 finger up, thumb tucked) ───────────
        if num_up == 0:
            return "fireball"

        # ── Chidori: Exactly index + middle extended, others down ─────────────
        if (fingers_up[1] and fingers_up[2] and
                not fingers_up[0] and not fingers_up[3] and not fingers_up[4]):
            return "chidori"

        # ── Rasengan: All 4 fingers extended OR open palm ─────────────────────
        if num_up >= 4:
            # Extra check: fingers roughly spread (not tightly closed)
            if self._is_open_palm(lm):
                return "rasengan"

        return None

    def _fingers_extended(self, lm) -> list[bool]:
        """
        Returns [thumb, index, middle, ring, pinky] as booleans.
        Uses tip-vs-pip y-coordinate comparison (higher = extended).
        Thumb uses x-axis comparison (left hand mirror handled simply).
        """
        tips   = [4,  8, 12, 16, 20]
        pips   = [3,  6, 10, 14, 18]

        extended = []

        # Thumb – compare x position of tip vs MCP joint
        thumb_tip = lm[4]
        thumb_ip  = lm[3]
        thumb_mcp = lm[2]
        # Extended if tip is farther from palm center than IP joint
        thumb_vec = (thumb_tip.x - thumb_ip.x, thumb_tip.y - thumb_ip.y)
        inner_vec = (thumb_ip.x  - thumb_mcp.x, thumb_ip.y  - thumb_mcp.y)
        thumb_ext = (thumb_vec[0]*inner_vec[0] + thumb_vec[1]*inner_vec[1]) > 0
        extended.append(thumb_ext)

        # Fingers 1-4: tip y < pip y  (higher on screen = extended)
        for i in range(1, 5):
            extended.append(lm[tips[i]].y < lm[pips[i]].y)

        return extended

    def _is_open_palm(self, lm) -> bool:
        """
        Check that finger tips are spread apart – distinguishes
        genuine open hand from 'accidentally' 4 fingers up.
        Uses average tip-to-tip distance.
        """
        tip_ids = [8, 12, 16, 20]
        tips = [(lm[i].x, lm[i].y) for i in tip_ids]
        dists = []
        for i in range(len(tips)):
            for j in range(i + 1, len(tips)):
                dx = tips[i][0] - tips[j][0]
                dy = tips[i][1] - tips[j][1]
                dists.append(math.sqrt(dx*dx + dy*dy))
        avg_dist = sum(dists) / len(dists)
        return avg_dist > 0.08   # normalized units; open palm spreads > 8%


# ─── Utility ──────────────────────────────────────────────────────────────────

def dist(a, b) -> float:
    return math.sqrt((a.x - b.x)**2 + (a.y - b.y)**2)
