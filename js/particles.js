// Glowing particle effects, shockwaves, speed lines, and floating score popups

export class ParticleSystem {
  constructor() {
    this.particles = [];
    this.rings = [];
    this.popups = [];
    this.speedLines = [];
  }

  reset() {
    this.particles = [];
    this.rings = [];
    this.popups = [];
    this.speedLines = [];
  }

  emitSpark(x, y, vx, vy, color = '#00f0ff', size = 2.5, life = 0.35) {
    this.particles.push({
      x, y, vx, vy,
      life, maxLife: life,
      size, color,
      gravity: 420,
      drag: 0.96,
    });
  }

  emitExhaust(x, y, vx, vy, color = '#ff2a85', size = 5, life = 0.28) {
    this.particles.push({
      x, y, vx, vy,
      life, maxLife: life,
      size, color,
      gravity: -30,
      drag: 0.92,
    });
  }

  emitBurst(x, y, count, color = '#00f0ff', speed = 260) {
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const sp = speed * (0.35 + Math.random() * 0.85);
      this.emitSpark(
        x, y,
        Math.cos(a) * sp,
        Math.sin(a) * sp - 40,
        color,
        2 + Math.random() * 3,
        0.35 + Math.random() * 0.4
      );
    }
  }

  emitRing(x, y, maxRadius = 60, color = '#00f0ff') {
    this.rings.push({
      x, y,
      radius: 6,
      maxRadius,
      life: 0.38,
      maxLife: 0.38,
      color,
    });
  }

  addPopup(x, y, text, color = '#00f0ff') {
    this.popups.push({
      x, y,
      vy: -55,
      text,
      color,
      life: 1.05,
      maxLife: 1.05,
    });
  }

  update(dt, speedRatio) {
    // Update particles
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.life -= dt;
      if (p.life <= 0) {
        this.particles.splice(i, 1);
        continue;
      }
      p.vy += p.gravity * dt;
      const damp = Math.pow(p.drag, dt * 60);
      p.vx *= damp;
      p.vy *= damp;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
    }

    // Update rings
    for (let i = this.rings.length - 1; i >= 0; i--) {
      const r = this.rings[i];
      r.life -= dt;
      if (r.life <= 0) {
        this.rings.splice(i, 1);
        continue;
      }
      const t = 1 - r.life / r.maxLife;
      r.radius = 6 + (r.maxRadius - 6) * (1 - Math.pow(1 - t, 3));
    }

    // Update popups
    for (let i = this.popups.length - 1; i >= 0; i--) {
      const pop = this.popups[i];
      pop.life -= dt;
      if (pop.life <= 0) {
        this.popups.splice(i, 1);
        continue;
      }
      pop.y += pop.vy * dt;
      pop.vy *= 0.95;
    }

    // Spawn screen-space speed lines when moving fast
    if (speedRatio > 0.55 && Math.random() < (speedRatio - 0.5) * 0.9) {
      this.speedLines.push({
        x: 1.05,
        y: Math.random(),
        len: 0.08 + Math.random() * 0.14,
        speed: 1.8 + speedRatio * 2.2,
        alpha: 0.12 + (speedRatio - 0.55) * 0.35,
        color: Math.random() > 0.3 ? '#00f0ff' : '#ff2a85',
      });
    }

    for (let i = this.speedLines.length - 1; i >= 0; i--) {
      const s = this.speedLines[i];
      s.x -= s.speed * dt;
      if (s.x + s.len < -0.1) {
        this.speedLines.splice(i, 1);
      }
    }
  }

  renderWorld(ctx) {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';

    for (const p of this.particles) {
      const alpha = Math.max(0, p.life / p.maxLife);
      ctx.globalAlpha = alpha;
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size * (0.4 + 0.6 * alpha), 0, Math.PI * 2);
      ctx.fill();
    }

    for (const r of this.rings) {
      const alpha = Math.max(0, r.life / r.maxLife);
      ctx.globalAlpha = alpha * 0.8;
      ctx.strokeStyle = r.color;
      ctx.lineWidth = 3 * alpha;
      ctx.beginPath();
      ctx.arc(r.x, r.y, r.radius, 0, Math.PI * 2);
      ctx.stroke();
    }

    ctx.restore();

    // Floating popups
    ctx.save();
    ctx.font = '800 15px "Segoe UI", system-ui, sans-serif';
    ctx.textAlign = 'center';
    for (const pop of this.popups) {
      const alpha = Math.min(1, (pop.life / pop.maxLife) * 1.4);
      ctx.globalAlpha = alpha;
      ctx.fillStyle = pop.color;
      ctx.shadowColor = pop.color;
      ctx.shadowBlur = 12;
      ctx.fillText(pop.text, pop.x, pop.y);
    }
    ctx.restore();
  }

  renderScreen(ctx, width, height) {
    if (this.speedLines.length === 0) return;
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (const s of this.speedLines) {
      ctx.globalAlpha = s.alpha;
      ctx.strokeStyle = s.color;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(s.x * width, s.y * height);
      ctx.lineTo((s.x + s.len) * width, s.y * height);
      ctx.stroke();
    }
    ctx.restore();
  }
}
