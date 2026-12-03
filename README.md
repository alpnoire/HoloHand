# HoloHand Ping Pong

**A webcam-controlled ping-pong game where your open hand becomes the paddle.**

HoloHand uses real-time hand tracking to turn your palm into a virtual table-tennis racket. Move your hand to line up with the incoming ball, return it across the table and rally against a computer-controlled opponent.

## Features

- **Open-palm paddle:** no pinch gesture or physical controller required.
- **Live hand tracking:** your virtual racket follows your palm in real time.
- **Hand-powered returns:** paddle movement influences the ball's direction and speed.
- **Computer opponent:** an AI paddle tracks the ball and returns shots.
- **Arcade scoring:** player score, opponent score and rally counter.
- **Ball physics:** table boundaries, rebounds, spin and a motion trail.
- **Local processing:** camera frames and hand landmarks are processed in the browser. No backend or API key is required.

## Tech stack

- JavaScript (ES modules)
- Three.js for 3D rendering
- MediaPipe Tasks Vision for hand landmark detection
- Vite for local development and production builds

## Run locally

Requirements: Node.js 18+ and a Chromium-based browser (Chrome or Edge).

```bash
git clone https://github.com/alpnoire/HoloHand.git
cd HoloHand
git checkout physics-lab
npm install
npm run dev
```

Open the local URL printed by Vite, allow camera access and start playing. Camera access works on `localhost` or an HTTPS deployment.

To create a production build:

```bash
npm run build
npm run preview
```

## Controls

| Action | How |
| --- | --- |
| Position paddle | Move your open hand |
| Return the ball | Intercept it with the virtual paddle |
| Add power / angle | Move your hand as you make contact |
| Restart match | Press `R` |

## Project structure

```text
src/
  main.js           Application loop, hand input and game UI
  handTracking.js   MediaPipe hand tracking
  gestureEngine.js  Landmark and palm-position processing
  physicsWorld.js   Table, paddles, ball physics, AI and scoring
  styles.css        Interface styling
public/
scripts/
index.html
```

## Notes

- Use even lighting and keep your playing hand fully inside the camera frame.
- The palm centre controls the paddle. You do not need to pinch or make a special gesture.
- The opponent is a lightweight computer-controlled paddle for this interactive prototype.
- The camera feed and landmark processing stay on-device.

## Roadmap

- Add selectable difficulty levels and smarter opponent behaviour.
- Improve depth-aware hand tracking and 3D ball trajectory.
- Add multiplayer and match statistics.
- Add sound effects and customizable paddles.

## Credits

The Physics Lab branch is a hand-tracking game rework of the original HoloHand prototype, originally credited to Tuba Khan in the project materials. This branch adds the ping-pong game, computer opponent and open-palm paddle interaction. Original attribution and the MIT license are retained.

## License

MIT. See [LICENSE](LICENSE).
