# 🍃 AI Naruto Jutsu Recognition System

Real-time hand sign detection with animated jutsu effects.

## Quick Start

```bash
# 1. Create virtual environment (recommended)
python -m venv venv
source venv/bin/activate          # Windows: venv\Scripts\activate

# 2. Install dependencies
pip install -r requirements.txt

# 3. Run the server
python app.py

# 4. Open browser
# http://localhost:5000
```

## Hand Signs

| Gesture | Action |
|---------|--------|
| Open palm (all fingers spread) | 🌀 Rasengan |
| Index + Middle finger up only  | ⚡ Chidori  |
| Closed fist (all fingers down) | 🔥 Fireball |

## Project Structure

```
jutsu-app/
├── app.py              ← Flask server + MediaPipe pipeline
├── gesture_detector.py ← Rule-based hand sign classifier
├── requirements.txt
├── templates/
│   └── index.html      ← UI shell
└── static/
    ├── css/style.css   ← Glassmorphism theme
    └── js/
        ├── app.js      ← Camera / SSE / UI controller
        ├── effects.js  ← Canvas particle animations
        └── audio.js    ← Web Audio API sound synth
```

## Troubleshooting

- **Camera not found**: Try a different camera index in `app.py` (`cv2.VideoCapture(1)`)
- **mediapipe install fails**: Use Python 3.9–3.11 (not 3.12+)
- **No sound**: Click anywhere on the page first (browser autoplay policy)
