// Realistic 2D dual-wheel suspension bike physics & futuristic neon bike renderer

export class Bike {
  constructor() {
    this.wheelBase = 28; // half-wheelbase
    this.wheelR = 13;
    this.wheelDrop = 13;
    this.reset();
  }

  reset() {
    this.x = 120;
    this.y = -26;
    this.vx = 0;
    this.vy = 0;
    this.angle = 0;
    this.angVel = 0;

    this.wheelSpin = 0;
    this.rearGrounded = false;
    this.frontGrounded = false;
    this.coyoteTime = 0;
    this.jumpCooldown = 0;

    this.nitro = 100;
    this.isBoosting = false;
    this.boostPadTimer = 0;
    this.displaySpeedKmh = 0;
    this.lastGroundY = 0;

    this.airTime = 0;
    this.airRotation = 0;
    this.flipsThisJump = 0;

    this.alive = true;
    this.crashReason = '';
    this.topSpeedKmh = 0;
    this.score = 0;
    this.distanceMeters = 0;

    // Rider neon scarf trail points
    this.scarf = [];
    for (let i = 0; i < 8; i++) {
      this.scarf.push({ x: this.x - i * 6, y: this.y - 24 });
    }
  }

  getSpeedKmh() {
    return Math.round(this.displaySpeedKmh);
  }

  update(dt, input, terrain, particles, audio) {
    if (!this.alive) return;

    const subSteps = 3;
    const h = dt / subSteps;

    if (this.jumpCooldown > 0) this.jumpCooldown -= dt;
    if (this.boostPadTimer > 0) this.boostPadTimer -= dt;

    // Nitro handling (works anytime boost is held, including mid-air thruster)
    const wantsBoost = input.boost && this.nitro > 2;
    if (wantsBoost) {
      this.isBoosting = true;
      this.nitro = Math.max(0, this.nitro - 24 * dt);
    } else {
      this.isBoosting = false;
      this.nitro = Math.min(100, this.nitro + 7.5 * dt);
    }

    const wasGrounded = this.rearGrounded || this.frontGrounded;
    let landedThisFrame = false;

    for (let s = 0; s < subSteps; s++) {
      this._physicsStep(h, input, terrain);
    }

    const isGrounded = this.rearGrounded || this.frontGrounded;

    // Coyote time & Jump
    if (isGrounded) {
      if (!wasGrounded && this.airTime > 0.25) {
        landedThisFrame = true;
      }
      this.coyoteTime = 0.12;
    } else {
      this.coyoteTime = Math.max(0, this.coyoteTime - dt);
      this.airTime += dt;
      this.airRotation += this.angVel * dt;

      // Check full flips (forgiving 5.4 rad threshold)
      const fullFlips = Math.floor(Math.abs(this.airRotation) / 5.4);
      if (fullFlips > this.flipsThisJump) {
        this.flipsThisJump = fullFlips;
        const isBackflip = this.airRotation < 0;
        const bonus = 500 * fullFlips;
        this.score += bonus;
        this.nitro = Math.min(100, this.nitro + 35);
        particles.addPopup(
          this.x,
          this.y - 52,
          `${isBackflip ? 'BACKFLIP' : 'FRONTFLIP'} +${bonus}`,
          '#ff2a85'
        );
        particles.emitRing(this.x, this.y, 65, '#ff2a85');
        audio.playFlip();
      }
    }

    // Landing feedback
    if (landedThisFrame) {
      const surf = terrain.getSurface(this.x);
      const slopeAngle = surf.exists ? Math.atan(surf.slope) : 0;
      const diff = Math.abs(this._normalizeAngle(this.angle - slopeAngle));

      if (diff < 0.28 && this.airTime > 0.4) {
        this.score += 200;
        this.nitro = Math.min(100, this.nitro + 15);
        particles.addPopup(this.x, this.y - 44, 'PERFECT LANDING +200', '#00f0ff');
        particles.emitRing(this.x, this.y + 12, 48, '#00f0ff');
      }

      particles.emitBurst(this.x, this.y + 16, 12, '#00f0ff', 180);
      audio.playLand(Math.min(1, this.airTime));
      this.airTime = 0;
      this.airRotation = 0;
      this.flipsThisJump = 0;
    } else if (isGrounded) {
      this.airTime = 0;
      this.airRotation = 0;
      this.flipsThisJump = 0;
    }

    // Jump impulse
    if (input.jumpPressed && this.coyoteTime > 0 && this.jumpCooldown <= 0) {
      this.vy = Math.min(this.vy, 0) - 390;
      this.vx += 35;
      this.coyoteTime = 0;
      this.jumpCooldown = 0.22;
      this.rearGrounded = false;
      this.frontGrounded = false;
      particles.emitBurst(this.x - 14, this.y + 18, 10, '#00f0ff', 200);
      particles.emitRing(this.x, this.y + 16, 40, '#00f0ff');
      audio.playJump();
    }

    // Wheel spin & exhaust particles
    const speed = Math.hypot(this.vx, this.vy);
    const rawKmh = speed * 0.32;
    this.displaySpeedKmh += (rawKmh - this.displaySpeedKmh) * (1 - Math.exp(-10 * dt));
    this.wheelSpin += (this.vx / this.wheelR) * dt;
    this.distanceMeters = Math.max(this.distanceMeters, Math.floor((this.x - 120) / 16));
    const kmh = this.getSpeedKmh();
    if (kmh > this.topSpeedKmh) this.topSpeedKmh = kmh;

    // Emit tire sparks & thruster exhaust
    const cos = Math.cos(this.angle);
    const sin = Math.sin(this.angle);
    const tailX = this.x - cos * 32 + sin * 4;
    const tailY = this.y - sin * 32 - cos * 4;

    if (this.isBoosting || this.boostPadTimer > 0) {
      for (let i = 0; i < 2; i++) {
        particles.emitExhaust(
          tailX + (Math.random() - 0.5) * 4,
          tailY + (Math.random() - 0.5) * 4,
          this.vx * 0.2 - cos * (220 + Math.random() * 100),
          this.vy * 0.2 - sin * (220 + Math.random() * 100),
          Math.random() > 0.4 ? '#00f0ff' : '#ff2a85',
          5.5,
          0.26
        );
      }
    } else if (input.throttle && speed > 80) {
      if (Math.random() < 0.65) {
        particles.emitExhaust(
          tailX,
          tailY,
          this.vx * 0.15 - cos * 110,
          this.vy * 0.15 - sin * 110,
          '#00f0ff',
          3.5,
          0.2
        );
      }
    }

    if (this.rearGrounded && input.throttle && Math.random() < 0.45) {
      const rwX = this.x - cos * this.wheelBase - sin * (this.wheelDrop + this.wheelR);
      const rwY = this.y - sin * this.wheelBase + cos * (this.wheelDrop + this.wheelR);
      particles.emitSpark(
        rwX,
        rwY,
        this.vx * 0.2 - 90 - Math.random() * 80,
        -40 - Math.random() * 70,
        '#00f0ff',
        2.2,
        0.25
      );
    }

    // Check Boost Pads
    for (const pad of terrain.boostPads) {
      if (this.x >= pad.x1 && this.x <= pad.x2 && Math.abs(this.y - pad.y) < 42) {
        if (this.boostPadTimer <= 0.1) {
          this.vx = Math.max(this.vx + 280, 960);
          this.boostPadTimer = 0.65;
          particles.emitRing(this.x, this.y, 55, '#00ff9d');
          particles.addPopup(this.x, this.y - 45, 'SPEED SURGE', '#00ff9d');
          audio.playBoost();
        }
      }
    }

    // Check Energy Orbs
    for (const orb of terrain.orbs) {
      if (orb.collected) continue;
      if (Math.hypot(this.x - orb.x, this.y - orb.y) < 38) {
        orb.collected = true;
        this.score += 100;
        this.nitro = Math.min(100, this.nitro + 18);
        particles.emitBurst(orb.x, orb.y, 10, '#00f0ff', 170);
        particles.emitRing(orb.x, orb.y, 32, '#00f0ff');
        particles.addPopup(orb.x, orb.y - 20, '+100', '#00f0ff');
        audio.playOrb();
      }
    }

    // Check Laser Obstacles
    for (const obs of terrain.obstacles) {
      const dx = Math.abs(this.x - obs.x);
      if (dx < obs.w * 0.5 + 16) {
        const bikeBottom = this.y + 20;
        const obsTop = obs.y - obs.h;
        if (bikeBottom > obsTop + 4) {
          this._triggerCrash('LASER BARRIER IMPACT', particles, audio);
          return;
        }
      }
    }

    // Check Head / Rider Ground Collision
    const headX = this.x + sin * 24;
    const headY = this.y - cos * 24;
    const headSurf = terrain.getSurface(headX);
    if (headSurf.exists && headY > headSurf.y - 4) {
      this._triggerCrash('HEAD IMPACT', particles, audio);
      return;
    }

    // Check Abyss / Hole Fall (relative to last road height or absolute floor)
    const centerSurf = terrain.getSurface(this.x);
    if (centerSurf.exists) {
      this.lastGroundY = centerSurf.y;
    } else if (this.y > this.lastGroundY + 140) {
      this._triggerCrash('FELL INTO THE ABYSS', particles, audio);
      return;
    }

    if (this.y > 700) {
      this._triggerCrash('FELL INTO THE ABYSS', particles, audio);
      return;
    }

    // Update neon scarf trail
    const neckX = this.x - cos * 6 + sin * 22;
    const neckY = this.y - sin * 6 - cos * 22;
    this.scarf[0].x = neckX;
    this.scarf[0].y = neckY;
    for (let i = 1; i < this.scarf.length; i++) {
      const prev = this.scarf[i - 1];
      const cur = this.scarf[i];
      const targetX = prev.x - cos * 5 - this.vx * 0.008;
      const targetY = prev.y - sin * 5 + Math.sin(performance.now() * 0.018 + i) * 1.4;
      cur.x += (targetX - cur.x) * Math.min(1, dt * 28);
      cur.y += (targetY - cur.y) * Math.min(1, dt * 28);
    }
  }

  _physicsStep(dt, input, terrain) {
    const gravity = 980;
    this.vy += gravity * dt;

    const cos = Math.cos(this.angle);
    const sin = Math.sin(this.angle);

    // Wheel world positions
    const rearLocalX = -this.wheelBase;
    const frontLocalX = this.wheelBase;
    const wheelLocalY = this.wheelDrop;

    const rx = this.x + rearLocalX * cos - wheelLocalY * sin;
    const ry = this.y + rearLocalX * sin + wheelLocalY * cos;

    const fx = this.x + frontLocalX * cos - wheelLocalY * sin;
    const fy = this.y + frontLocalX * sin + wheelLocalY * cos;

    const rSurf = terrain.getSurface(rx);
    const fSurf = terrain.getSurface(fx);

    this.rearGrounded = false;
    this.frontGrounded = false;

    const springK = 34;
    const damperC = 9.5;

    const applyWheelContact = (wx, wy, surf, isRear) => {
      if (!surf.exists) return;
      const bottomY = wy + this.wheelR;
      const pen = bottomY - surf.y;
      if (pen <= 0) return;

      if (isRear) this.rearGrounded = true;
      else this.frontGrounded = true;

      // Project slightly out if deep penetration
      if (pen > 10) {
        this.y -= (pen - 10) * 0.55;
      }

      // Relative velocity at wheel contact point
      const relX = wx - this.x;
      const relY = wy - this.y;
      const vwx = this.vx - this.angVel * relY;
      const vwy = this.vy + this.angVel * relX;

      // Normal velocity
      const vDotN = vwx * surf.normalX + vwy * surf.normalY;
      const normalForce = Math.max(0, pen * springK - vDotN * damperC);

      const fnX = surf.normalX * normalForce;
      const fnY = surf.normalY * normalForce;

      this.vx += fnX * dt * 16;
      this.vy += fnY * dt * 16;

      // Torque from suspension force
      const torque = relX * fnY - relY * fnX;
      this.angVel += torque * dt * 0.024;

      // Tangential drive / brake
      const tx = -surf.normalY;
      const ty = surf.normalX;
      const maxSpeed = this.isBoosting || this.boostPadTimer > 0 ? 1180 : 720;

      if (isRear && (input.throttle || this.isBoosting)) {
        const baseAccel = this.isBoosting ? 1650 : 840;
        const vTangent = this.vx * tx + this.vy * ty;
        // Smooth asymptotic acceleration curve toward maxSpeed
        const headroom = Math.max(0, 1 - Math.max(0, vTangent) / maxSpeed);
        const smoothAccel = baseAccel * (0.25 + 0.75 * headroom);
        if (vTangent < maxSpeed) {
          this.vx += tx * smoothAccel * dt;
          this.vy += ty * smoothAccel * dt;
        }
      }

      if (input.brake) {
        const vTangent = this.vx * tx + this.vy * ty;
        const brakeForce = vTangent > 0 ? -780 : -240;
        this.vx += tx * brakeForce * dt;
        this.vy += ty * brakeForce * dt;
      }

      // Rolling resistance
      this.vx *= Math.pow(0.996, dt * 60);
    };

    applyWheelContact(rx, ry, rSurf, true);
    applyWheelContact(fx, fy, fSurf, false);

    // Mid-air & ground pitch control (controlled, intentional flipping)
    const grounded = this.rearGrounded || this.frontGrounded;
    if (!grounded && this.isBoosting) {
      // Mid-air nitro thruster push along bike orientation
      this.vx += cos * 650 * dt;
      this.vy += sin * 650 * dt;
    }

    const pitchPower = grounded ? 2.8 : 8.2;
    if (input.left) {
      this.angVel -= pitchPower * dt;
    }
    if (input.right) {
      this.angVel += pitchPower * dt;
    }

    // Angular damping
    const angDamp = grounded ? 0.80 : 0.935;
    this.angVel *= Math.pow(angDamp, dt * 60);
    this.angVel = Math.max(-5.5, Math.min(5.5, this.angVel));

    this.x += this.vx * dt;
    this.y += this.vy * dt;
    this.angle += this.angVel * dt;
  }

  _triggerCrash(reason, particles, audio) {
    this.alive = false;
    this.crashReason = reason;
    particles.emitBurst(this.x, this.y, 42, '#ff2a85', 380);
    particles.emitBurst(this.x, this.y, 26, '#00f0ff', 320);
    particles.emitRing(this.x, this.y, 95, '#ff2a85');
    audio.playCrash();
  }

  _normalizeAngle(a) {
    while (a > Math.PI) a -= Math.PI * 2;
    while (a < -Math.PI) a += Math.PI * 2;
    return a;
  }

  render(ctx) {
    if (!this.alive) return;

    ctx.save();
    ctx.translate(this.x, this.y);
    ctx.rotate(this.angle);

    // 1. Headlight cone
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const cone = ctx.createLinearGradient(22, -4, 240, 20);
    cone.addColorStop(0, 'rgba(0, 240, 255, 0.32)');
    cone.addColorStop(1, 'rgba(0, 240, 255, 0)');
    ctx.fillStyle = cone;
    ctx.beginPath();
    ctx.moveTo(24, -6);
    ctx.lineTo(250, -48);
    ctx.lineTo(250, 56);
    ctx.lineTo(24, 2);
    ctx.closePath();
    ctx.fill();
    ctx.restore();

    // 2. Wheels
    this._drawWheel(ctx, -this.wheelBase, this.wheelDrop);
    this._drawWheel(ctx, this.wheelBase, this.wheelDrop);

    // 3. Suspension forks
    ctx.strokeStyle = '#6c759d';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(-12, 2);
    ctx.lineTo(-this.wheelBase, this.wheelDrop);
    ctx.moveTo(18, -6);
    ctx.lineTo(this.wheelBase, this.wheelDrop);
    ctx.stroke();

    // 4. Futuristic sports bike chassis
    ctx.fillStyle = '#0e0b24';
    ctx.strokeStyle = '#00f0ff';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(-30, 2);
    ctx.lineTo(-14, -8);
    ctx.lineTo(12, -10);
    ctx.lineTo(31, -2);
    ctx.lineTo(22, 7);
    ctx.lineTo(-22, 7);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Magenta side accent stripe
    ctx.strokeStyle = '#ff2a85';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(-24, 2);
    ctx.lineTo(4, -4);
    ctx.lineTo(22, 1);
    ctx.stroke();

    // Thruster nozzle
    ctx.fillStyle = this.isBoosting ? '#ffffff' : '#00f0ff';
    ctx.fillRect(-33, -1, 5, 6);

    // 5. Cyber Rider silhouette
    // Torso & arms leaning forward
    ctx.strokeStyle = '#18143a';
    ctx.lineWidth = 7;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(-10, -7);
    ctx.lineTo(2, -21);
    ctx.lineTo(15, -13);
    ctx.stroke();

    // Neon spine accent
    ctx.strokeStyle = '#00f0ff';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(-10, -8);
    ctx.lineTo(1, -21);
    ctx.stroke();

    // Helmet
    ctx.fillStyle = '#120e30';
    ctx.beginPath();
    ctx.arc(4, -26, 7.5, 0, Math.PI * 2);
    ctx.fill();

    // Glowing cyan visor
    ctx.fillStyle = '#00f0ff';
    ctx.beginPath();
    ctx.ellipse(8.5, -26, 4.5, 2.5, 0.15, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();

    // 6. Rider neon scarf trail (world space)
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.strokeStyle = '#ff2a85';
    ctx.lineWidth = 3;
    ctx.lineCap = 'round';
    ctx.beginPath();
    for (let i = 0; i < this.scarf.length; i++) {
      const p = this.scarf[i];
      if (i === 0) ctx.moveTo(p.x, p.y);
      else ctx.lineTo(p.x, p.y);
    }
    ctx.stroke();
    ctx.restore();
  }

  _drawWheel(ctx, x, y) {
    ctx.save();
    ctx.translate(x, y);

    // Tire
    ctx.fillStyle = '#070612';
    ctx.beginPath();
    ctx.arc(0, 0, this.wheelR, 0, Math.PI * 2);
    ctx.fill();

    // Neon outer rim glow
    ctx.strokeStyle = '#00f0ff';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(0, 0, this.wheelR - 2, 0, Math.PI * 2);
    ctx.stroke();

    // Spinning spokes
    ctx.rotate(this.wheelSpin);
    ctx.strokeStyle = 'rgba(0, 240, 255, 0.55)';
    ctx.lineWidth = 1.5;
    for (let i = 0; i < 3; i++) {
      const a = (i * Math.PI) / 3;
      ctx.beginPath();
      ctx.moveTo(Math.cos(a) * -9, Math.sin(a) * -9);
      ctx.lineTo(Math.cos(a) * 9, Math.sin(a) * 9);
      ctx.stroke();
    }

    // Center hub
    ctx.fillStyle = '#ff2a85';
    ctx.beginPath();
    ctx.arc(0, 0, 3, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
  }
}
