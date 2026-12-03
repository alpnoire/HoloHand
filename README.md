# HoloHand Physics Lab

**A browser-based spatial interaction experiment where your empty hands manipulate a virtual 3D object.**

HoloHand uses a webcam and real-time hand tracking to let you grab, move, rotate, zoom and throw a virtual object without holding a physical controller or prop.

## Features

- **Virtual pinch grip:** pinch thumb and index finger near the orb to grab it.
- **Palm-follow movement:** move your hand and the orb follows its position.
- **Wrist rotation:** twist your wrist to rotate the held object.
- **Two-hand zoom:** move both hands apart to zoom in; bring them closer to zoom out.
- **Physics:** gravity, release velocity, bouncing and floor boundaries.
- **Mouse wheel zoom:** test object scaling without a webcam.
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

Open the local URL printed by Vite, allow camera access, and enter the physics lab. Camera access works on `localhost` or an HTTPS deployment.

To create a production build:

```bash
npm run build
npm run preview
```

## Controls

| Action | Gesture |
| --- | --- |
| Grab the orb | Pinch thumb and index finger near it |
| Move the orb | Move your pinched hand |
| Rotate the orb | Twist your wrist while pinching |
| Zoom in | Move both hands farther apart |
| Zoom out | Bring both hands closer together |
| Release / throw | Separate thumb and index finger |
| Reset object | Press `R` |
| Mouse zoom | Scroll the mouse wheel |

## Project structure

```text
src/
  main.js           Application loop, hand input, zoom and UI
  handTracking.js   MediaPipe hand tracking
  gestureEngine.js  Landmark processing, pinch and wrist pose
  physicsWorld.js   Three.js scene and virtual object physics
  styles.css        Interface styling
public/
scripts/
index.html
```

## Notes

- Use even lighting and keep both hands fully inside the camera frame for two-hand zoom.
- Pinch interaction is designed around relative thumb-index distance, so it does not depend on classifying a fully open palm.
- Physics is a lightweight custom simulation intended for this interactive prototype, not a general-purpose rigid-body engine.
- The camera feed and landmark processing stay on-device. MediaPipe assets may be downloaded during installation by the setup script.

## Roadmap

- Improve depth-aware hand/object interaction.
- Add more virtual objects and material properties.
- Upgrade to a dedicated rigid-body physics engine.
- Add spatial experiments such as pendulums, collisions and particle systems.

## Credits

The Physics Lab branch is a physics-focused rework of the original HoloHand prototype, originally credited to Tuba Khan in the project materials. This branch adds the virtual-object physics playground and interaction updates. Original attribution and the MIT license are retained.

## License

MIT. See [LICENSE](LICENSE).
