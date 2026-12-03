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
  toastTimer = setTimeout(() => $('toast').classList.remove('show'), 1500);
}
const physics = new PhysicsWorld(scene, camera, (event, value) => {
  if (event === 'GRABBED') toast('Virtual grip locked · move and twist');
  if (event === 'THROWN') toast('Released · ' + value.toFixed(1) + ' m/s');
});
const tracker = new HandTracker(), gestures = new GestureEngine();
let cameraOn = false, lastVideoTime = -1, hands = [], heldHand = null;
let zoomAnchor = null, zoomStart = 1, zoomDistance = 0;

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
    setStatus('Hand tracking ready', 'ok');
    toast('Pinch to grab · use two hands to zoom');
  } catch (error) {
    console.error(error);
    setStatus('Camera unavailable', 'warn');
    $('hint').textContent = 'Allow camera access, then reload. Keep both hands visible and well lit.';
  }
}
$('btn-cam').onclick = startCamera;
$('btn-mouse').onclick = () => { $('start').classList.add('gone'); setStatus('Mouse test mode'); };
$('btn-feed').onclick = () => document.body.classList.toggle('feed');

function updateZoom(live) {
  if (live.length < 2) {
    zoomAnchor = null;
    zoomDistance = 0;
    return false;
  }
  const a = live[0].palm, b = live[1].palm;
  const distance = Math.hypot(a.x - b.x, a.y - b.y);
  if (!zoomAnchor) {
    zoomAnchor = true;
    zoomDistance = Math.max(0.08, distance);
    zoomStart = physics.getScale();
  }
  const ratio = distance / Math.max(0.08, zoomDistance);
  physics.setScale(THREE.MathUtils.clamp(zoomStart * ratio, 0.55, 2.25));
  $('gesture').textContent = ratio > 1.04 ? 'ZOOMING IN' : ratio < 0.96 ? 'ZOOMING OUT' : 'TWO-HAND ZOOM';
  return true;
}

function releaseHeld() {
  if (heldHand !== null) physics.release(heldHand);
  heldHand = null;
}
function updateHands(dt) {
  const live = hands.filter((h) => !h.held);
  $('hand-count').textContent = String(live.length);
  const zooming = updateZoom(live);

  if (physics.heldBy !== null) {
    const holder = live.find((h) => h.id === heldHand);
    if (holder && holder.pinching) {
      physics.moveHand(holder.id, holder.palm.x, holder.palm.y, dt, holder.roll || 0);
      if (!zooming) $('gesture').textContent = 'VIRTUAL GRIP · TWIST';
      return;
    }
    releaseHeld();
  }
  for (const hand of live) {
    if (hand.pinching && physics.tryGrab(hand.id, hand.pinchPt.x, hand.pinchPt.y, hand.palm.x, hand.palm.y)) {
      heldHand = hand.id;
      physics.moveHand(hand.id, hand.palm.x, hand.palm.y, dt, hand.roll || 0);
      if (!zooming) $('gesture').textContent = 'VIRTUAL GRIP · TWIST';
      return;
    }
  }
  if (!zooming) $('gesture').textContent = live.some((h) => h.pinching) ? 'PINCH DETECTED' : (live[0]?.gesture || 'Waiting');
}

function drawHands() {
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, width, height);
  for (const hand of hands.filter((h) => !h.held)) {
    const points = hand.lm.map((p) => ({ x: p.x * width, y: p.y * height }));
    ctx.save();
    ctx.lineWidth = 2;
    ctx.strokeStyle = hand.id === heldHand ? '#8df7c2' : 'rgba(255,255,255,.78)';
    ctx.shadowColor = ctx.strokeStyle; ctx.shadowBlur = 9;
    for (const [a, b] of HAND_CONNECTIONS) {
      ctx.beginPath(); ctx.moveTo(points[a].x, points[a].y); ctx.lineTo(points[b].x, points[b].y); ctx.stroke();
    }
    for (const p of points) {
      ctx.beginPath(); ctx.arc(p.x, p.y, 2.3, 0, Math.PI * 2); ctx.fillStyle = '#fff'; ctx.fill();
    }
    if (hand.pinching) {
      const p = hand.pinchPt;
      ctx.beginPath(); ctx.arc(p.x * width, p.y * height, 12, 0, Math.PI * 2);
      ctx.strokeStyle = '#8df7c2'; ctx.lineWidth = 2; ctx.stroke();
    }
    ctx.restore();
  }
}

addEventListener('wheel', (event) => {
  physics.setScale(THREE.MathUtils.clamp(physics.getScale() * (event.deltaY < 0 ? 1.08 : 0.92), 0.55, 2.25));
}, { passive: true });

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
  if (event.key.toLowerCase() === 'r') {
    releaseHeld(); zoomAnchor = null; physics.reset(); toast('Object reset');
  }
});
