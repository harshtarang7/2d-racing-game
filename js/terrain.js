// Procedural futuristic neon highway: hills, ramps, gaps, boost pads, obstacles, and orbs

export class Terrain {
  constructor() {
    this.step = 44; // world units per control point
    this.points = [];
    this.obstacles = [];
    this.boostPads = [];
    this.ramps = [];
    this.orbs = [];

    this.generatedUpTo = 0;
    this.currentY = 0;
    this.currentSlope = 0;

    this.reset();
  }

  reset() {
    this.points = [];
    this.obstacles = [];
    this.boostPads = [];
    this.ramps = [];
    this.orbs = [];
    this.generatedUpTo = 0;
    this.currentY = 0;

    // Flat starting runway for smooth launch (-400 to +700)
    for (let x = -440; x <= 704; x += this.step) {
      this.points.push({ x, y: 0, gap: false });
      this.generatedUpTo = x;
    }

    // Place a few welcoming orbs on the starting straight
    for (let i = 0; i < 4; i++) {
      this.orbs.push({ x: 340 + i * 75, y: -38, collected: false, phase: i * 0.6 });
    }

    this.ensureGenerated(3200);
  }

  ensureGenerated(targetX) {
    while (this.generatedUpTo < targetX) {
      this._generateNextFeature();
    }
  }

  pruneBefore(minX) {
    while (this.points.length > 4 && this.points[1].x < minX) {
      this.points.shift();
    }
    this.obstacles = this.obstacles.filter(o => o.x > minX);
    this.boostPads = this.boostPads.filter(b => b.x2 > minX);
    this.ramps = this.ramps.filter(r => r.x2 > minX);
    this.orbs = this.orbs.filter(o => o.x > minX);
  }

  _pushPoint(y, gap = false) {
    const x = this.generatedUpTo + this.step;
    this.points.push({ x, y, gap });
    this.generatedUpTo = x;
    this.currentY = y;
  }

  _generateNextFeature() {
    const distMeters = Math.max(0, this.generatedUpTo / 16);
    const difficulty = Math.min(1, distMeters / 1600);
    const r = Math.random();

    // Keep baseline height within comfortable bounds
    const pullBack = -this.currentY * 0.08;

    if (distMeters > 80 && r < 0.22 + difficulty * 0.1) {
      // Launch Ramp + optional Gap + Orb Arc
      this._addRampAndGap(difficulty);
    } else if (distMeters > 50 && r < 0.44 + difficulty * 0.12) {
      // Flat/gentle section with Laser Barrier obstacle(s)
      this._addObstacleRun(difficulty);
    } else if (r < 0.64) {
      // Boost Pad + Fast Hill
      this._addBoostHill();
    } else {
      // Rolling Neon Hills
      this._addRollingHills(pullBack, difficulty);
    }
  }

  _addRollingHills(pullBack, difficulty) {
    const count = 10 + Math.floor(Math.random() * 8);
    const amp = 45 + Math.random() * (55 + difficulty * 45);
    const freq = 0.28 + Math.random() * 0.18;
    const startY = this.currentY;

    for (let i = 1; i <= count; i++) {
      const t = i / count;
      const envelope = Math.sin(t * Math.PI);
      const wave = Math.sin(i * freq) * amp * envelope;
      const y = startY + pullBack * t + wave;
      this._pushPoint(y, false);

      if (i % 3 === 0 && Math.random() > 0.35) {
        this.orbs.push({
          x: this.generatedUpTo,
          y: y - 42,
          collected: false,
          phase: Math.random() * Math.PI * 2,
        });
      }
    }
  }

  _addBoostHill() {
    const padStart = this.generatedUpTo + this.step;
    const padSteps = 4;
    const baseY = this.currentY;

    for (let i = 0; i < padSteps; i++) {
      this._pushPoint(baseY, false);
    }
    this.boostPads.push({
      x1: padStart,
      x2: this.generatedUpTo,
      y: baseY,
    });

    // Smooth swoop up after boost
    const hillSteps = 10;
    const height = 70 + Math.random() * 55;
    for (let i = 1; i <= hillSteps; i++) {
      const t = i / hillSteps;
      const y = baseY - Math.sin(t * Math.PI) * height;
      this._pushPoint(y, false);
      if (i >= 3 && i <= 7 && i % 2 === 1) {
        this.orbs.push({
          x: this.generatedUpTo,
          y: y - 46,
          collected: false,
          phase: i * 0.5,
        });
      }
    }
  }

  _addRampAndGap(difficulty) {
    // Approach flat
    const baseY = this.currentY;
    this._pushPoint(baseY, false);
    this._pushPoint(baseY, false);

    // Ramp up
    const rampStart = this.generatedUpTo;
    const rampSteps = 5;
    const rampHeight = 68 + Math.random() * 35;
    for (let i = 1; i <= rampSteps; i++) {
      const t = i / rampSteps;
      // Quadratic ease-in curve for crisp launch lip
      const y = baseY - (t * t) * rampHeight;
      this._pushPoint(y, false);
    }
    const lipX = this.generatedUpTo;
    const lipY = this.currentY;
    this.ramps.push({ x1: rampStart, x2: lipX, y1: baseY, y2: lipY });

    // Gap!
    const gapSteps = 3 + Math.floor(Math.random() * (2 + difficulty * 2));
    for (let i = 0; i < gapSteps; i++) {
      this._pushPoint(lipY + 300, true);
    }

    // Orb arc over the gap
    const gapSpan = (gapSteps + 1) * this.step;
    for (let i = 1; i <= 4; i++) {
      const t = i / 5;
      const ox = lipX + t * gapSpan;
      const arc = Math.sin(t * Math.PI) * 95;
      this.orbs.push({
        x: ox,
        y: lipY - 35 - arc,
        collected: false,
        phase: i * 0.7,
      });
    }

    // Landing deck slightly lower than lip for forgiving, fun landings
    const landY = Math.min(180, lipY + 25 + Math.random() * 35);
    for (let i = 0; i < 6; i++) {
      this._pushPoint(landY, false);
    }
  }

  _addObstacleRun(difficulty) {
    const baseY = this.currentY;
    const totalSteps = 14;
    for (let i = 1; i <= totalSteps; i++) {
      this._pushPoint(baseY, false);
    }

    const runStart = this.generatedUpTo - totalSteps * this.step;
    const firstObsX = runStart + this.step * 5;
    this.obstacles.push({
      x: firstObsX,
      y: baseY,
      w: 22,
      h: 36 + Math.random() * 10,
      passed: false,
    });
    this.orbs.push({
      x: firstObsX,
      y: baseY - 82,
      collected: false,
      phase: 0,
    });

    if (difficulty > 0.3 && Math.random() > 0.4) {
      const secondObsX = firstObsX + this.step * 6;
      this.obstacles.push({
        x: secondObsX,
        y: baseY,
        w: 22,
        h: 38 + Math.random() * 12,
        passed: false,
      });
      this.orbs.push({
        x: secondObsX,
        y: baseY - 85,
        collected: false,
        phase: 1.2,
      });
    }
  }

  // Returns { exists, y, slope, normalX, normalY } at world x
  getSurface(x) {
    if (this.points.length < 2) {
      return { exists: true, y: 0, slope: 0, normalX: 0, normalY: -1 };
    }

    const firstX = this.points[0].x;
    const idx = Math.floor((x - firstX) / this.step);

    if (idx < 0) {
      return { exists: true, y: this.points[0].y, slope: 0, normalX: 0, normalY: -1 };
    }
    if (idx >= this.points.length - 1) {
      const last = this.points[this.points.length - 1];
      return { exists: !last.gap, y: last.y, slope: 0, normalX: 0, normalY: -1 };
    }

    const p1 = this.points[idx];
    const p2 = this.points[idx + 1];

    if (p1.gap || p2.gap) {
      return { exists: false, y: 9999, slope: 0, normalX: 0, normalY: -1 };
    }

    const t = (x - p1.x) / this.step;
    // Smooth cosine interpolation for buttery terrain curvature
    const mu = (1 - Math.cos(t * Math.PI)) * 0.5;
    const y = p1.y * (1 - mu) + p2.y * mu;

    // Derivative of cosine interpolation: dy/dx
    const dyDt = ((p2.y - p1.y) * Math.PI * Math.sin(t * Math.PI)) * 0.5;
    const slope = dyDt / this.step;
    const len = Math.hypot(1, slope);

    return {
      exists: true,
      y,
      slope,
      normalX: slope / len,
      normalY: -1 / len,
    };
  }

  render(ctx, camX, camY, viewW, viewH, time) {
    const leftX = camX - viewW * 0.7;
    const rightX = camX + viewW * 1.1;

    // Collect contiguous solid segments
    const segments = [];
    let currentSeg = [];
    for (const pt of this.points) {
      if (pt.x < leftX - this.step * 2 || pt.x > rightX + this.step * 2) {
        if (pt.x > rightX + this.step * 2) break;
        if (!pt.gap) {
          // Keep last point before leftX for smooth entry
          currentSeg = [pt];
        }
        continue;
      }
      if (pt.gap) {
        if (currentSeg.length > 1) segments.push(currentSeg);
        currentSeg = [];
      } else {
        currentSeg.push(pt);
      }
    }
    if (currentSeg.length > 1) segments.push(currentSeg);

    const bottomY = camY + viewH + 200;

    // 1. Draw solid cyber-road bodies & neon edges
    for (const seg of segments) {
      // Fill below road
      const grad = ctx.createLinearGradient(0, seg[0].y - 120, 0, bottomY);
      grad.addColorStop(0, '#120d31');
      grad.addColorStop(0.25, '#09061d');
      grad.addColorStop(1, '#03020a');

      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.moveTo(seg[0].x, bottomY);
      for (const p of seg) {
        ctx.lineTo(p.x, p.y);
      }
      ctx.lineTo(seg[seg.length - 1].x, bottomY);
      ctx.closePath();
      ctx.fill();

      // Subtle vertical neon support ribs under road
      ctx.strokeStyle = 'rgba(0, 240, 255, 0.08)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      for (let i = 0; i < seg.length; i += 3) {
        const p = seg[i];
        ctx.moveTo(p.x, p.y + 8);
        ctx.lineTo(p.x, bottomY);
      }
      ctx.stroke();

      // Sub-surface glowing magenta trim line
      ctx.strokeStyle = 'rgba(255, 42, 133, 0.35)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      for (let i = 0; i < seg.length; i++) {
        const p = seg[i];
        if (i === 0) ctx.moveTo(p.x, p.y + 14);
        else ctx.lineTo(p.x, p.y + 14);
      }
      ctx.stroke();

      // Top neon road surface (3-pass glow)
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';

      ctx.strokeStyle = 'rgba(0, 240, 255, 0.22)';
      ctx.lineWidth = 12;
      ctx.beginPath();
      seg.forEach((p, i) => (i === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y)));
      ctx.stroke();

      ctx.strokeStyle = 'rgba(0, 240, 255, 0.65)';
      ctx.lineWidth = 5;
      ctx.stroke();

      ctx.strokeStyle = '#b8fbff';
      ctx.lineWidth = 2;
      ctx.stroke();
    }

    // 2. Boost Pads
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (const pad of this.boostPads) {
      if (pad.x2 < leftX || pad.x1 > rightX) continue;
      ctx.strokeStyle = '#00ff9d';
      ctx.lineWidth = 6;
      ctx.beginPath();
      ctx.moveTo(pad.x1, pad.y - 2);
      ctx.lineTo(pad.x2, pad.y - 2);
      ctx.stroke();

      // Animated chevrons
      const pulse = (time * 60) % 28;
      ctx.strokeStyle = '#aaffdd';
      ctx.lineWidth = 2.5;
      for (let cx = pad.x1 + 12 + pulse; cx < pad.x2 - 12; cx += 28) {
        ctx.beginPath();
        ctx.moveTo(cx - 6, pad.y - 10);
        ctx.lineTo(cx + 4, pad.y - 5);
        ctx.lineTo(cx - 6, pad.y);
        ctx.stroke();
      }
    }

    // 3. Launch Ramp accents
    for (const ramp of this.ramps) {
      if (ramp.x2 < leftX || ramp.x1 > rightX) continue;
      const surf = this.getSurface(ramp.x2 - 12);
      ctx.fillStyle = '#ffbe0b';
      ctx.globalAlpha = 0.75 + 0.25 * Math.sin(time * 8);
      ctx.beginPath();
      ctx.arc(ramp.x2, ramp.y2 - 4, 5, 0, Math.PI * 2);
      ctx.fill();
      if (surf.exists) {
        ctx.strokeStyle = 'rgba(255, 190, 11, 0.55)';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(ramp.x1, ramp.y1 - 4);
        ctx.lineTo(ramp.x2, ramp.y2 - 4);
        ctx.stroke();
      }
    }

    // 4. Laser Barrier Obstacles
    for (const obs of this.obstacles) {
      if (obs.x < leftX - 40 || obs.x > rightX + 40) continue;
      const bx = obs.x - obs.w * 0.5;
      const by = obs.y - obs.h;

      // Emitter base
      ctx.globalAlpha = 1;
      ctx.fillStyle = '#240b36';
      ctx.fillRect(bx - 3, obs.y - 8, obs.w + 6, 8);

      // Glowing laser core
      const flicker = 0.75 + 0.25 * Math.sin(time * 22 + obs.x);
      ctx.fillStyle = `rgba(255, 42, 133, ${0.35 * flicker})`;
      ctx.fillRect(bx - 4, by - 4, obs.w + 8, obs.h);

      ctx.fillStyle = `rgba(255, 42, 133, ${0.9 * flicker})`;
      ctx.fillRect(bx + 2, by, obs.w - 4, obs.h - 6);

      // Horizontal laser beams inside barrier
      ctx.fillStyle = '#ffd6e7';
      for (let ly = by + 6; ly < obs.y - 10; ly += 10) {
        ctx.fillRect(bx, ly, obs.w, 2.5);
      }
    }

    // 5. Energy Orbs
    for (const orb of this.orbs) {
      if (orb.collected || orb.x < leftX - 30 || orb.x > rightX + 30) continue;
      const bob = Math.sin(time * 4.5 + orb.phase) * 5;
      const oy = orb.y + bob;

      ctx.fillStyle = 'rgba(0, 240, 255, 0.28)';
      ctx.beginPath();
      ctx.arc(orb.x, oy, 14, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#00f0ff';
      ctx.beginPath();
      ctx.arc(orb.x, oy, 7, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(orb.x - 1.5, oy - 1.5, 2.5, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }
}
