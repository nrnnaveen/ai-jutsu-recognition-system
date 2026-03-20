"""
AI Naruto Jutsu Recognition System - Backend
Flask server with MediaPipe hand tracking and gesture detection.
Streams video frames to frontend via Server-Sent Events.
"""

import cv2
import mediapipe as mp
import numpy as np
import base64
import json
import time
import math
from flask import Flask, Response, render_template, jsonify
from flask_cors import CORS
from collections import deque
from gesture_detector import GestureDetector

app = Flask(__name__)
CORS(app)

# ─── Global State ─────────────────────────────────────────────────────────────
camera = None
camera_active = False
gesture_detector = GestureDetector()

# MediaPipe setup
mp_hands = mp.solutions.hands
mp_drawing = mp.solutions.drawing_utils
mp_drawing_styles = mp.solutions.drawing_styles

hands_model = mp_hands.Hands(
    static_image_mode=False,
    max_num_hands=2,
    min_detection_confidence=0.7,
    min_tracking_confidence=0.6,
    model_complexity=0
)


# ─── Routes ───────────────────────────────────────────────────────────────────

@app.route("/")
def index():
    return render_template("index.html")


@app.route("/api/start_camera", methods=["POST"])
def start_camera():
    global camera, camera_active
    if camera_active:
        return jsonify({"status": "already_running"})
    camera = cv2.VideoCapture(0)
    if not camera.isOpened():
        # Try fallback camera index
        camera = cv2.VideoCapture(1)
    camera.set(cv2.CAP_PROP_FRAME_WIDTH, 640)
    camera.set(cv2.CAP_PROP_FRAME_HEIGHT, 480)
    camera.set(cv2.CAP_PROP_FPS, 30)
    camera_active = True
    return jsonify({"status": "started"})


@app.route("/api/stop_camera", methods=["POST"])
def stop_camera():
    global camera, camera_active
    camera_active = False
    if camera:
        camera.release()
        camera = None
    gesture_detector.reset()
    return jsonify({"status": "stopped"})


@app.route("/api/video_feed")
def video_feed():
    """
    Server-Sent Events stream.
    Each event contains a base64 JPEG frame + detected gesture JSON.
    """
    def generate():
        while camera_active and camera and camera.isOpened():
            ret, frame = camera.read()
            if not ret:
                time.sleep(0.01)
                continue

            # Flip for mirror effect (feels natural)
            frame = cv2.flip(frame, 1)

            # RGB conversion for MediaPipe
            rgb_frame = cv2.cvtColor(frame, cv2.COLOR_BGR2RGB)
            rgb_frame.flags.writeable = False
            results = hands_model.process(rgb_frame)
            rgb_frame.flags.writeable = True

            detected_gesture = None
            hand_positions = []

            if results.multi_hand_landmarks:
                for hand_idx, hand_landmarks in enumerate(results.multi_hand_landmarks):
                    # Draw stylized landmarks
                    mp_drawing.draw_landmarks(
                        frame,
                        hand_landmarks,
                        mp_hands.HAND_CONNECTIONS,
                        mp_drawing_styles.get_default_hand_landmarks_style(),
                        mp_drawing_styles.get_default_hand_connections_style()
                    )

                    # Get landmark positions as normalized coords
                    lm = hand_landmarks.landmark
                    h, w = frame.shape[:2]

                    # Wrist center for effect overlay
                    cx = int(lm[0].x * w)
                    cy = int(lm[0].y * h)
                    hand_positions.append({"x": cx, "y": cy,
                                           "nx": lm[0].x, "ny": lm[0].y})

                    # Classify gesture
                    gesture = gesture_detector.classify(lm, w, h)
                    if gesture and not detected_gesture:
                        detected_gesture = gesture

            # Encode frame to JPEG → base64
            _, buffer = cv2.imencode(".jpg", frame,
                                     [cv2.IMWRITE_JPEG_QUALITY, 75])
            b64 = base64.b64encode(buffer).decode("utf-8")

            payload = json.dumps({
                "frame": b64,
                "gesture": detected_gesture,
                "hands": hand_positions
            })

            yield f"data: {payload}\n\n"
            time.sleep(0.001)   # yield control; frame rate capped by camera

    return Response(generate(),
                    mimetype="text/event-stream",
                    headers={
                        "Cache-Control": "no-cache",
                        "X-Accel-Buffering": "no"
                    })


@app.route("/api/status")
def status():
    return jsonify({
        "camera_active": camera_active,
        "gestures": ["rasengan", "chidori", "fireball", "none"]
    })


# ─── Entry point ──────────────────────────────────────────────────────────────
if __name__ == "__main__":
    print("=" * 55)
    print("  🍃 AI Naruto Jutsu Recognition System - v1.0")
    print("  Open your browser at: http://localhost:5000")
    print("=" * 55)
    app.run(debug=False, threaded=True, host="0.0.0.0", port=5000)
