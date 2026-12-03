import * as THREE from 'three';

export class PhysicsWorld {
  constructor(scene, camera, onEvent = () => {}) {
    this.scene = scene;
    this.camera = camera;
    this.onEvent = onEvent;
    this.raycaster = new THREE.Raycaster();
    this.pointer = new THREE.Vector2();
    this.hit = new THREE.Vector3();
    this.plane = new THREE.Plane(new THREE.Vector3(0, 0, 1), -0.35);
    this.heldBy = null;
    this.heldBall = null;
    this.holdOffset = new THREE.Vector3();
    this.gravity = 8.5;
    this.restitution = 0.76;
    this.drag = 0.997;
    this.bounds = { x: 5.8, floor: -3.2, ceiling: 3.4 };

    scene.add(new THREE.HemisphereLight(0xc6eaff, 0x10152e, 2.0));
    const key = new THREE.DirectionalLight(0xffffff, 2.2);
    key.position.set(-3, 6, 8);
    scene.add(key);

    const floor = new THREE.Mesh(
      new THREE.PlaneGeometry(30, 18),
      new THREE.MeshStandardMaterial({ color: 0x10182b, roughness: 0.88, metalness: 0.15, transparent: true, opacity: 0.82 })
    );
    floor.rotation.x = -Math.PI / 2;
    floor.position.set(0, this.bounds.floor - 0.12, 0);
    scene.add(floor);
    const grid = new THREE.GridHelper(24, 36, 0x3c8da8, 0x26334e);
    grid.position.set(0, this.bounds.floor - 0.105, 0);
    scene.add(grid);

    this.ball = this.addBall([0, 0.8, 0.35], 0x56d9ff, 0.62);
    this.ball.velocity.set(0, 0, 0);
    this.ball.sleeping = true;
  }

  addBall(position, color, radius) {
    const group = new THREE.Group();
    group.position.set(...position);
    const material = new THREE.MeshStandardMaterial({
      color, roughness: 0.17, metalness: 0.28,
      emissive: color, emissiveIntensity: 0.32
    });
    const sphere = new THREE.Mesh(new THREE.SphereGeometry(radius, 48, 36), material);
    sphere.castShadow = true;
    group.add(sphere);
    const ringMat = new THREE.MeshStandardMaterial({
      color: 0xe6fbff, emissive: 0x55cfff, emissiveIntensity: 0.75,
      metalness: 0.65, roughness: 0.22
    });
    const ringA = new THREE.Mesh(new THREE.TorusGeometry(radius * 1.035, 0.018, 8, 80), ringMat);
    const ringB = new THREE.Mesh(new THREE.TorusGeometry(radius * 1.045, 0.012, 8, 80), ringMat.clone());
    ringB.rotation.x = Math.PI / 2;
    const ringC = new THREE.Mesh(new THREE.TorusGeometry(radius * 1.055, 0.009, 8, 80), ringMat.clone());
    ringC.rotation.y = Math.PI / 2;
    group.add(ringA, ringB, ringC);
    const halo = new THREE.Mesh(
      new THREE.SphereGeometry(radius * 1.12, 32, 24),
      new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.07, side: THREE.BackSide })
    );
    group.add(halo);
    this.scene.add(group);
    return { mesh: group, radius, velocity: new THREE.Vector3(), sleeping: false };
  }

  getScale() { return this.ball.mesh.scale.x; }

  setScale(scale) {
    const value = THREE.MathUtils.clamp(scale, 0.55, 2.25);
    this.ball.mesh.scale.setScalar(value);
  }

  worldPoint(nx, ny) {
    this.pointer.set(nx * 2 - 1, 1 - ny * 2);
    this.raycaster.setFromCamera(this.pointer, this.camera);
    this.raycaster.ray.intersectPlane(this.plane, this.hit);
    return this.hit.clone();
  }

  tryGrab(handId, pinchX, pinchY, palmX, palmY) {
    if (this.heldBy !== null) return false;
    const pinch = this.worldPoint(pinchX, pinchY);
    const radius = this.ball.radius * this.getScale();
    if (pinch.distanceTo(this.ball.mesh.position) > radius + 0.62) return false;
    const palm = this.worldPoint(palmX, palmY);
    this.heldBy = handId;
    this.heldBall = this.ball;
    this.holdOffset.copy(this.ball.mesh.position).sub(palm);
    this.ball.velocity.set(0, 0, 0);
    this.ball.sleeping = false;
    this.onEvent('GRABBED');
    return true;
  }

  moveHand(handId, nx, ny, dt, roll = 0) {
    if (this.heldBy !== handId || !this.heldBall) return;
    const p = this.worldPoint(nx, ny).add(this.holdOffset);
    const step = Math.max(0.008, dt);
    this.heldBall.velocity.copy(p).sub(this.heldBall.mesh.position).divideScalar(step).clampLength(0, 18);
    this.heldBall.mesh.position.copy(p);
    this.heldBall.mesh.rotation.z = -roll;
    this.heldBall.mesh.rotation.x = Math.sin(roll) * 0.35;
  }

  release(handId) {
    if (this.heldBy !== handId || !this.heldBall) return false;
    const ball = this.heldBall;
    ball.velocity.multiplyScalar(0.82);
    this.onEvent('THROWN', ball.velocity.length());
    this.heldBy = null;
    this.heldBall = null;
    return true;
  }

  update(dt) {
    const ball = this.ball;
    if (ball === this.heldBall || ball.sleeping) return;
    const step = Math.min(dt, 1 / 30);
    const radius = ball.radius * this.getScale();
    ball.velocity.y -= this.gravity * step;
    ball.mesh.position.addScaledVector(ball.velocity, step);
    ball.velocity.multiplyScalar(Math.pow(this.drag, step * 60));
    ball.mesh.rotation.x += step * (ball.velocity.z * 0.25 + 0.25);
    ball.mesh.rotation.y += step * (ball.velocity.x * 0.25 + 0.35);
    const p = ball.mesh.position;
    if (p.y - radius < this.bounds.floor) {
      p.y = this.bounds.floor + radius;
      if (Math.abs(ball.velocity.y) > 0.3) ball.velocity.y = Math.abs(ball.velocity.y) * this.restitution;
      else ball.velocity.y = 0;
      ball.velocity.x *= 0.91;
      if (ball.velocity.length() < 0.12) { ball.velocity.set(0, 0, 0); ball.sleeping = true; }
    }
    if (p.y + radius > this.bounds.ceiling) {
      p.y = this.bounds.ceiling - radius;
      ball.velocity.y = -Math.abs(ball.velocity.y) * this.restitution;
    }
    if (Math.abs(p.x) + radius > this.bounds.x) {
      p.x = Math.sign(p.x) * (this.bounds.x - radius);
      ball.velocity.x = -ball.velocity.x * this.restitution;
    }
  }

  reset() {
    this.release(this.heldBy);
    this.ball.mesh.position.set(0, 0.8, 0.35);
    this.ball.mesh.rotation.set(0, 0, 0);
    this.ball.mesh.scale.setScalar(1);
    this.ball.velocity.set(0, 0, 0);
    this.ball.sleeping = true;
  }
}
