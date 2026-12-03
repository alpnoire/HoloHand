import * as THREE from 'three';

export class PhysicsWorld {
  constructor(scene, camera, onEvent = () => {}) {
    this.scene = scene;
    this.camera = camera;
    this.onEvent = onEvent;
    this.raycaster = new THREE.Raycaster();
    this.pointer = new THREE.Vector2();
    this.hit = new THREE.Vector3();
    this.handPlane = new THREE.Plane(new THREE.Vector3(0, 0, 1), -0.35);

    this.bounds = { x: 4.25, y: 2.72 };
    this.ballRadius = 0.16;
    this.paddleRadius = 0.48;
    this.playerScore = 0;
    this.computerScore = 0;
    this.rally = 0;
    this.playing = false;
    this.waitingForServe = false;
    this.serveTimer = 0;
    this.hitCooldown = 0;
    this.playerReady = false;
    this.previousPaddle = null;
    this.paddleVelocity = new THREE.Vector2();
    this.ballVelocity = new THREE.Vector2();
    this.ballPosition = new THREE.Vector2(0, 0);
    this.lastPoint = '';

    scene.add(new THREE.HemisphereLight(0xd9f3ff, 0x10251f, 2.1));
    const key = new THREE.DirectionalLight(0xffffff, 2.4);
    key.position.set(-3, 5, 8);
    scene.add(key);

    this.buildCourt();
    this.playerPaddle = this.buildPaddle(0x37d9ff, 0.92);
    this.aiPaddle = this.buildPaddle(0xff6b72, 0.9);
    this.aiPosition = new THREE.Vector2(0, 2.18);
    this.aiPaddle.position.set(0, 2.18, 0.9);

    const ballMat = new THREE.MeshStandardMaterial({
      color: 0xffdc58, roughness: 0.28, metalness: 0.04,
      emissive: 0x9c6b08, emissiveIntensity: 0.22
    });
    this.ball = new THREE.Mesh(new THREE.SphereGeometry(this.ballRadius, 32, 24), ballMat);
    this.ball.position.set(0, 0, 0.72);
    scene.add(this.ball);

    this.ballShadow = new THREE.Mesh(
      new THREE.CircleGeometry(0.22, 24),
      new THREE.MeshBasicMaterial({ color: 0x020b0b, transparent: true, opacity: 0.34 })
    );
    this.ballShadow.position.set(0, 0, 0.34);
    scene.add(this.ballShadow);

    this.trailPoints = [];
    this.trailGeometry = new THREE.BufferGeometry();
    this.trailMaterial = new THREE.LineBasicMaterial({ color: 0xffdf72, transparent: true, opacity: 0.48 });
    this.trail = new THREE.Line(this.trailGeometry, this.trailMaterial);
    scene.add(this.trail);
  }

  buildCourt() {
    const table = new THREE.Mesh(
      new THREE.PlaneGeometry(this.bounds.x * 2 + 0.28, this.bounds.y * 2 + 0.28),
      new THREE.MeshStandardMaterial({ color: 0x12634f, roughness: 0.72, metalness: 0.08 })
    );
    table.position.z = 0.12;
    this.scene.add(table);

    const border = new THREE.LineSegments(
      new THREE.EdgesGeometry(new THREE.PlaneGeometry(this.bounds.x * 2 + 0.28, this.bounds.y * 2 + 0.28)),
      new THREE.LineBasicMaterial({ color: 0xe9fff8, transparent: true, opacity: 0.85 })
    );
    border.position.z = 0.14;
    this.scene.add(border);

    const lineMat = new THREE.MeshBasicMaterial({ color: 0xeafff7 });
    const line = (w, h, x, y) => {
      const mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, h), lineMat);
      mesh.position.set(x, y, 0.145);
      this.scene.add(mesh);
    };
    line(0.025, this.bounds.y * 2, 0, 0);
    line(this.bounds.x * 2, 0.025, 0, -this.bounds.y + 0.18);
    line(this.bounds.x * 2, 0.025, 0, this.bounds.y - 0.18);

    const net = new THREE.Mesh(
      new THREE.BoxGeometry(this.bounds.x * 2 + 0.3, 0.2, 0.1),
      new THREE.MeshStandardMaterial({ color: 0xd8e8e4, roughness: 0.85, transparent: true, opacity: 0.78 })
    );
    net.position.set(0, 0, 0.43);
    this.scene.add(net);
    const netTop = new THREE.Mesh(
      new THREE.BoxGeometry(this.bounds.x * 2 + 0.35, 0.035, 0.13),
      new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.6 })
    );
    netTop.position.set(0, 0.11, 0.45);
    this.scene.add(netTop);

    const floor = new THREE.Mesh(
      new THREE.PlaneGeometry(30, 20),
      new THREE.MeshStandardMaterial({ color: 0x091522, roughness: 0.95, transparent: true, opacity: 0.8 })
    );
    floor.position.z = -0.22;
    this.scene.add(floor);
  }

  buildPaddle(color, z) {
    const group = new THREE.Group();
    const face = new THREE.Mesh(
      new THREE.CircleGeometry(this.paddleRadius, 40),
      new THREE.MeshStandardMaterial({ color, roughness: 0.42, metalness: 0.08, emissive: color, emissiveIntensity: 0.13 })
    );
    face.position.z = 0.02;
    group.add(face);
    const rim = new THREE.Mesh(
      new THREE.TorusGeometry(this.paddleRadius, 0.045, 8, 48),
      new THREE.MeshStandardMaterial({ color: 0xf0fbff, metalness: 0.35, roughness: 0.3 })
    );
    rim.position.z = 0.04;
    group.add(rim);
    const handle = new THREE.Mesh(
      new THREE.BoxGeometry(0.17, 0.62, 0.11),
      new THREE.MeshStandardMaterial({ color: 0x9a6747, roughness: 0.75 })
    );
    handle.position.set(0, -0.5, -0.015);
    group.add(handle);
    const glow = new THREE.Mesh(
      new THREE.CircleGeometry(this.paddleRadius * 1.25, 40),
      new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.08 })
    );
    glow.position.z = -0.02;
    group.add(glow);
    group.position.z = z;
    this.scene.add(group);
    return group;
  }

  worldPoint(nx, ny) {
    this.pointer.set(nx * 2 - 1, 1 - ny * 2);
    this.raycaster.setFromCamera(this.pointer, this.camera);
    this.raycaster.ray.intersectPlane(this.handPlane, this.hit);
    return this.hit.clone();
  }

  updatePlayerPaddle(palm, dt) {
    if (!palm) {
      this.playerReady = false;
      this.previousPaddle = null;
      this.paddleVelocity.set(0, 0);
      this.playerPaddle.visible = false;
      return;
    }
    const p = this.worldPoint(palm.x, palm.y);
    p.x = THREE.MathUtils.clamp(p.x, -this.bounds.x + this.paddleRadius, this.bounds.x - this.paddleRadius);
    p.y = THREE.MathUtils.clamp(p.y, -this.bounds.y + this.paddleRadius, -0.42);
    const current = new THREE.Vector2(p.x, p.y);
    if (this.previousPaddle) {
      this.paddleVelocity.copy(current).sub(this.previousPaddle).divideScalar(Math.max(dt, 0.008)).clampLength(0, 13);
    } else {
      this.paddleVelocity.set(0, 0);
    }
    this.previousPaddle = current.clone();
    this.playerPaddle.position.set(p.x, p.y, 0.92);
    this.playerPaddle.visible = true;
    this.playerReady = true;
  }

  startGame() {
    this.playing = true;
    this.playerScore = 0;
    this.computerScore = 0;
    this.rally = 0;
    this.waitingForServe = true;
    this.serveTimer = 0.7;
    this.lastPoint = '';
    this.onEvent('SCORE', { player: 0, computer: 0, rally: 0 });
    this.onEvent('STATUS', 'Get ready · move your open hand');
  }

  serve() {
    this.ballPosition.set((Math.random() - 0.5) * 0.8, 0);
    this.ballVelocity.set((Math.random() - 0.5) * 1.2, -5.1);
    this.ball.position.set(this.ballPosition.x, this.ballPosition.y, 0.72);
    this.waitingForServe = false;
    this.hitCooldown = 0.15;
    this.trailPoints.length = 0;
    this.onEvent('SERVE');
  }

  hitPlayerPaddle() {
    const offset = (this.ballPosition.x - this.playerPaddle.position.x) / this.paddleRadius;
    const english = this.paddleVelocity.x * 0.48;
    this.ballVelocity.x = THREE.MathUtils.clamp(offset * 3.2 + english, -6.2, 6.2);
    this.ballVelocity.y = Math.max(4.8, Math.abs(this.ballVelocity.y) * 1.04 + 0.55);
    this.ballVelocity.clampLength(0, 8.5);
    this.rally++;
    this.hitCooldown = 0.16;
    this.onEvent('HIT', { rally: this.rally, side: 'player' });
    this.onEvent('SCORE', { player: this.playerScore, computer: this.computerScore, rally: this.rally });
  }

  hitAiPaddle() {
    const offset = (this.ballPosition.x - this.aiPosition.x) / this.paddleRadius;
    this.ballVelocity.x = THREE.MathUtils.clamp(offset * 3.1 + (Math.random() - 0.5) * 0.65, -5.8, 5.8);
    this.ballVelocity.y = -Math.max(4.7, Math.abs(this.ballVelocity.y) * 1.02 + 0.45);
    this.ballVelocity.clampLength(0, 8.2);
    this.hitCooldown = 0.18;
    this.onEvent('HIT', { rally: this.rally, side: 'opponent' });
  }

  scorePoint(winner) {
    if (winner === 'player') this.playerScore++;
    else this.computerScore++;
    this.lastPoint = winner;
    this.waitingForServe = true;
    this.serveTimer = 1.15;
    this.rally = 0;
    this.ballVelocity.set(0, 0);
    this.trailPoints.length = 0;
    this.onEvent('POINT', winner);
    this.onEvent('SCORE', { player: this.playerScore, computer: this.computerScore, rally: 0 });
  }

  update(dt) {
    if (!this.playing) return;
    const step = Math.min(dt, 1 / 30);
    this.hitCooldown = Math.max(0, this.hitCooldown - step);

    const targetX = THREE.MathUtils.clamp(this.ballPosition.x * 0.9, -this.bounds.x + 0.5, this.bounds.x - 0.5);
    this.aiPosition.x = THREE.MathUtils.damp(this.aiPosition.x, targetX, 3.2, step);
    this.aiPaddle.position.set(this.aiPosition.x, this.aiPosition.y, 0.9);

    if (this.waitingForServe) {
      this.serveTimer -= step;
      if (this.serveTimer <= 0) this.serve();
      return;
    }

    this.ballPosition.addScaledVector(this.ballVelocity, step);
    if (Math.abs(this.ballPosition.x) > this.bounds.x - this.ballRadius) {
      this.ballPosition.x = THREE.MathUtils.clamp(this.ballPosition.x, -this.bounds.x + this.ballRadius, this.bounds.x - this.ballRadius);
      this.ballVelocity.x *= -0.92;
    }

    if (this.hitCooldown <= 0 && this.ballVelocity.y < 0 && this.playerReady) {
      const dx = this.ballPosition.x - this.playerPaddle.position.x;
      const dy = this.ballPosition.y - this.playerPaddle.position.y;
      if (Math.hypot(dx, dy) < this.paddleRadius + this.ballRadius) this.hitPlayerPaddle();
    }

    if (this.hitCooldown <= 0 && this.ballVelocity.y > 0) {
      const dx = this.ballPosition.x - this.aiPosition.x;
      const dy = this.ballPosition.y - this.aiPosition.y;
      if (Math.hypot(dx, dy) < this.paddleRadius + this.ballRadius) this.hitAiPaddle();
    }

    if (this.ballPosition.y < -this.bounds.y - 0.15) this.scorePoint('opponent');
    else if (this.ballPosition.y > this.bounds.y + 0.15) this.scorePoint('player');

    this.ball.position.set(this.ballPosition.x, this.ballPosition.y, 0.72);
    this.ball.rotation.x += step * this.ballVelocity.y * 0.8;
    this.ball.rotation.y += step * this.ballVelocity.x * 0.8;
    this.ballShadow.position.x = this.ballPosition.x;
    this.ballShadow.position.y = this.ballPosition.y;
    this.ballShadow.material.opacity = THREE.MathUtils.clamp(0.34 - Math.abs(this.ballVelocity.y) * 0.018, 0.12, 0.34);

    this.trailPoints.push(new THREE.Vector3(this.ballPosition.x, this.ballPosition.y, 0.68));
    if (this.trailPoints.length > 10) this.trailPoints.shift();
    this.trailGeometry.setFromPoints(this.trailPoints);
  }

  reset() {
    this.playing = false;
    this.waitingForServe = true;
    this.ballPosition.set(0, 0);
    this.ballVelocity.set(0, 0);
    this.ball.position.set(0, 0, 0.72);
    this.playerScore = 0;
    this.computerScore = 0;
    this.rally = 0;
    this.previousPaddle = null;
    this.paddleVelocity.set(0, 0);
    this.trailPoints.length = 0;
    this.trailGeometry.setFromPoints([]);
    this.onEvent('SCORE', { player: 0, computer: 0, rally: 0 });
  }
}
