import './styles.css';
import * as THREE from 'three';
import { HandTracker } from './handTracking.js';
import { GestureEngine, HAND_CONNECTIONS } from './gestureEngine.js';
import { PhysicsWorld } from './physicsWorld.js';

const $ = (id) => document.getElementById(id);
const video = $('video'), canvas = $('scene'), overlay = $('fx'), ctx = overlay.getContext('2d');
let width = innerWidth, height = innerHeight, dpr = Math.min(devicePixelRatio || 1, 2);
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' });
renderer.setClearColor(0x000000, 0);
const camera = new THREE.PerspectiveCamera(48, width / height, 0.1, 100);
camera.position.set(0, 0, 11.5);
const scene = new THREE.Scene();
scene.fog = new THREE.FogExp2(0x080d19, 0.018);

function resize() {
  width = innerWidth; height = innerHeight; dpr = Math.min(devicePixelRatio || 1, 2);
  overlay.width = width * dpr; overlay.height = height * dpr;
  overlay.style.width = width + 'px'; overlay.style.height = height + 'px';
  camera.aspect = width / height; camera.updateProjectionMatrix();
  renderer.setPixelRatio(dpr); renderer.setSize(width, height, false);
}
resize();
addEventListener('resize', resize);

let toastTimer;
function toast(message) {
  $('toast').textContent = message;
  $('toast').classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => $('toast').classList.remove('show'), 1450);
}
const physics = new PhysicsWorld(scene, camera, (event, value) => {
  if (event === 'SCORE') {
    $('player-score').textContent = String(value.player);
    $('opponent-score').textContent = String(value.computer);
    $('rally-score').textContent = String(value.rally);
  }
  if (event === 'HIT' && value.side === 'player') toast(value.rally > 0 ? 'Nice return!' : 'Returned!');
  if (event === 'POINT') toast(value === 'player' ? 'Point! You scored.' : 'Point to the opponent');
  if (event === 'SERVE') toast('Rally on!');
});
const tracker = new HandTracker(), gestures = new GestureEngine();
let cameraOn = false, lastVideoTime = -1, hands = [];

function mapPoint(p) {
  const vw = video.videoWidth || 1280, vh = video.videoHeight || 720;
  const scale = Math.max(width / vw, height / vh);
  const ox = (width - vw * scale) / 2, oy = (height - vh * scale) / 2;
  return { x: ((1 - p.x) * vw * scale + ox) / width, y: (p.y * vh * scale + oy) / height };
}
function setStatus(text, cls = '') {
  $('status').textContent = text;
  $('status').className = cls;
}
async function startCamera() {
  $('start').classList.add('gone');
  setStatus('Starting camera…', 'warn');
  try {
    const stream = await navigator.mediaDevices.getUserMedia({
      video: { width: { ideal: 1280 }, height: { ideal: 720 }, facingMode: 'user' }, audio: false
    });
    video.srcObject = stream;
    await video.play();
    cameraOn = true;
    document.body.classList.add('feed');
    setStatus('Loading hand tracking…', 'warn');
    await tracker.init();
    physics.startGame();
    setStatus('Hand tracking ready', 'ok');
    toast('Open your hand · move it to return the ball');
  } catch (error) {
    console.error(error);
    setStatus('Camera unavailable', 'warn');
    $('hint').textContent = 'Allow camera access, then reload. Keep your playing hand visible and well lit.';
    $('start').classList.remove('gone');
  }
}
$('btn-cam').onclick = startCamera;
$('btn-feed').onclick = () => document.body.classList.toggle('feed');

function updateHands(dt) {
  const live = hands.filter((hand) => !hand.held);
  $('hand-count').textContent = String(live.length);
  const player = live[0];
  physics.updatePlayerPaddle(player ? player.palm : null, dt);
  if (player) {
    setStatus('Racket tracking', 'ok');
    $('gesture').textContent = 'HAND PADDLE ACTIVE';
  } else if (cameraOn) {
    setStatus('Looking for hand…', 'warn');
    $('gesture').textContent = 'SHOW YOUR HAND';
  }
}

function drawHands() {
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, width, height);
  for (const hand of hands.filter((h) => !h.held)) {
    const points = hand.lm.map((p) => ({ x: p.x * width, y: p.y * height }));
    ctx.save();
    ctx.lineWidth = 2;
    ctx.strokeStyle = '#8df7c2';
    ctx.shadowColor = ctx.strokeStyle;
    ctx.shadowBlur = 9;
    for (const [a, b] of HAND_CONNECTIONS) {
      ctx.beginPath(); ctx.moveTo(points[a].x, points[a].y); ctx.lineTo(points[b].x, points[b].y); ctx.stroke();
    }
    for (const p of points) {
      ctx.beginPath(); ctx.arc(p.x, p.y, 2.3, 0, Math.PI * 2); ctx.fillStyle = '#fff'; ctx.fill();
    }
    ctx.restore();
  }
}

let previous = performance.now() / 1000;
function frame(now) {
  const time = now / 1000, dt = Math.min(0.04, Math.max(0.001, time - previous));
  previous = time;
  if (cameraOn && tracker.ready && video.readyState >= 2 && video.currentTime !== lastVideoTime) {
    lastVideoTime = video.currentTime;
    const detected = tracker.detect(video, now);
    hands = gestures.update(detected, time, mapPoint, (video.videoWidth || 16) / (video.videoHeight || 9)).hands;
  }
  updateHands(dt);
  physics.update(dt);
  drawHands();
  renderer.render(scene, camera);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

addEventListener('keydown', (event) => {
  if (event.key.toLowerCase() === 'r' && cameraOn) {
    physics.startGame();
    toast('New match · first serve coming up');
  }
});
