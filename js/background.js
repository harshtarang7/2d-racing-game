// Multi-layer parallax cyberpunk city at night

function seededRandom(seed) {
  let s = seed % 2147483647;
  if (s <= 0) s += 2147483646;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

export class CyberpunkBackground {
  constructor() {
    this.stars = [];
    this.farBuildings = [];
    this.midBuildings = [];
    this.nearStructures = [];
    this.trafficStreaks = [];
    this.tileWidth = 2400;

    this._initStars();
    this._initBuildings();
    this._initTraffic();
  }

  _initStars() {
    const rand = seededRandom(1337);
    for (let i = 0; i < 90; i++) {
      this.stars.push({
        x: rand(),
        y: rand() * 0.58,
        r: 0.6 + rand() * 1.4,
        phase: rand() * Math.PI * 2,
        speed: 0.8 + rand() * 2.0,
      });
    }
  }

  _initBuildings() {
    const randFar = seededRandom(42);
    let x = 0;
    while (x < this.tileWidth) {
      const w = 70 + randFar() * 110;
      const h = 160 + randFar() * 260;
      const hasSpire = randFar() > 0.55;
      const accent = randFar() > 0.5 ? '#5c3cff' : '#1b7aff';
      this.farBuildings.push({ x, w, h, hasSpire, accent });
      x += w + 8 + randFar() * 24;
    }

    const randMid = seededRandom(99);
    const neonColors = ['#00f0ff', '#ff2a85', '#9d4edd', '#3a86ff'];
    x = 0;
    while (x < this.tileWidth) {
      const w = 58 + randMid() * 92;
      const h = 110 + randMid() * 210;
      const neon = neonColors[Math.floor(randMid() * neonColors.length)];
      const hasSign = randMid() > 0.48;
      const signY = 20 + randMid() * Math.max(20, h - 70);
      const signH = 10 + randMid() * 20;
      const hasStrip = randMid() > 0.45;
      const windowCols = Math.max(2, Math.floor((w - 16) / 14));
      const windowRows = Math.max(3, Math.floor((h - 24) / 18));
      const windowMask = [];
      for (let r = 0; r < windowRows; r++) {
        for (let c = 0; c < windowCols; c++) {
          if (randMid() > 0.42) {
            windowMask.push({ r, c, bright: randMid() > 0.72 });
          }
        }
      }
      this.midBuildings.push({
        x, w, h, neon, hasSign, signY, signH, hasStrip,
        windowCols, windowRows, windowMask
      });
      x += w + 10 + randMid() * 26;
    }

    const randNear = seededRandom(777);
    x = 0;
    while (x < this.tileWidth) {
      const w = 90 + randNear() * 140;
      const h = 45 + randNear() * 85;
      const neon = randNear() > 0.5 ? '#00f0ff' : '#ff2a85';
      this.nearStructures.push({ x, w, h, neon });
      x += w + 35 + randNear() * 65;
    }
  }

  _initTraffic() {
    const rand = seededRandom(2026);
    for (let i = 0; i < 16; i++) {
      this.trafficStreaks.push({
        x: rand() * this.tileWidth,
        yRatio: 0.48 + rand() * 0.28,
        len: 28 + rand() * 55,
        speed: (rand() > 0.5 ? 1 : -1) * (120 + rand() * 180),
        color: rand() > 0.45 ? '#00f0ff' : '#ff2a85',
      });
    }
  }

  update(dt) {
    for (const s of this.trafficStreaks) {
      s.x += s.speed * dt;
      if (s.x < -100) s.x += this.tileWidth + 200;
      if (s.x > this.tileWidth + 100) s.x -= this.tileWidth + 200;
    }
  }

  render(ctx, width, height, cameraX, time) {
    // 1. Deep night sky gradient
    const sky = ctx.createLinearGradient(0, 0, 0, height);
    sky.addColorStop(0, '#040212');
    sky.addColorStop(0.45, '#0b0624');
    sky.addColorStop(0.82, '#180c3a');
    sky.addColorStop(1, '#220f4a');
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, width, height);

    // 2. Stars
    for (const s of this.stars) {
      const alpha = 0.3 + 0.55 * Math.sin(time * s.speed + s.phase);
      ctx.fillStyle = `rgba(210, 225, 255, ${Math.max(0.1, alpha)})`;
      ctx.beginPath();
      ctx.arc(s.x * width, s.y * height, s.r, 0, Math.PI * 2);
      ctx.fill();
    }

    // 3. Futuristic cyber-moon / orbital glow
    const moonX = width * 0.78;
    const moonY = height * 0.2;
    const moonR = Math.min(width, height) * 0.085;

    const moonHalo = ctx.createRadialGradient(moonX, moonY, moonR * 0.4, moonX, moonY, moonR * 3.2);
    moonHalo.addColorStop(0, 'rgba(138, 43, 226, 0.28)');
    moonHalo.addColorStop(0.5, 'rgba(0, 240, 255, 0.08)');
    moonHalo.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = moonHalo;
    ctx.beginPath();
    ctx.arc(moonX, moonY, moonR * 3.2, 0, Math.PI * 2);
    ctx.fill();

    const moonGrad = ctx.createLinearGradient(moonX, moonY - moonR, moonX, moonY + moonR);
    moonGrad.addColorStop(0, '#ff4da6');
    moonGrad.addColorStop(0.55, '#9d4edd');
    moonGrad.addColorStop(1, '#240046');
    ctx.fillStyle = moonGrad;
    ctx.beginPath();
    ctx.arc(moonX, moonY, moonR, 0, Math.PI * 2);
    ctx.fill();

    // Horizontal synthwave scanlines on moon
    ctx.fillStyle = '#0b0624';
    for (let i = 1; i <= 5; i++) {
      const sy = moonY + moonR * (0.12 + i * 0.16);
      const sh = 1.5 + i * 0.9;
      ctx.fillRect(moonX - moonR - 2, sy, moonR * 2 + 4, sh);
    }

    // 4. Sweeping sky searchlights
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (let i = 0; i < 3; i++) {
      const baseX = width * (0.2 + i * 0.32);
      const angle = Math.sin(time * (0.35 + i * 0.12) + i * 2) * 0.28;
      ctx.save();
      ctx.translate(baseX, height * 0.88);
      ctx.rotate(angle);
      const beam = ctx.createLinearGradient(0, 0, 0, -height * 0.78);
      beam.addColorStop(0, i % 2 === 0 ? 'rgba(0, 240, 255, 0.08)' : 'rgba(255, 42, 133, 0.07)');
      beam.addColorStop(1, 'rgba(0, 0, 0, 0)');
      ctx.fillStyle = beam;
      ctx.beginPath();
      ctx.moveTo(-18, 0);
      ctx.lineTo(18, 0);
      ctx.lineTo(110, -height * 0.78);
      ctx.lineTo(-110, -height * 0.78);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }
    ctx.restore();

    // 5. Far skyline
    const horizonY = height * 0.84;
    this._renderLayer(ctx, width, horizonY, cameraX * 0.08, (offsetX) => {
      for (const b of this.farBuildings) {
        const bx = b.x - offsetX;
        if (bx + b.w < -40 || bx > width + 40) continue;
        const by = horizonY - b.h;
        ctx.fillStyle = '#0d0929';
        ctx.fillRect(bx, by, b.w, b.h + 120);

        // Subtle top rim
        ctx.fillStyle = b.accent;
        ctx.globalAlpha = 0.25;
        ctx.fillRect(bx, by, b.w, 2);
        ctx.globalAlpha = 1;

        if (b.hasSpire) {
          ctx.fillStyle = '#130e36';
          ctx.fillRect(bx + b.w * 0.48, by - 36, 3, 36);
          ctx.fillStyle = '#ff2a85';
          ctx.fillRect(bx + b.w * 0.48 - 1, by - 38, 5, 3);
        }
      }
    });

    // 6. Mid cyberpunk skyline
    this._renderLayer(ctx, width, horizonY, cameraX * 0.22, (offsetX) => {
      for (const b of this.midBuildings) {
        const bx = b.x - offsetX;
        if (bx + b.w < -40 || bx > width + 40) continue;
        const by = horizonY - b.h;

        ctx.fillStyle = '#110b30';
        ctx.fillRect(bx, by, b.w, b.h + 140);

        // Vertical neon edge strip
        if (b.hasStrip) {
          ctx.fillStyle = b.neon;
          ctx.globalAlpha = 0.55;
          ctx.fillRect(bx + 2, by + 6, 2, b.h - 10);
          ctx.globalAlpha = 1;
        }

        // Lit windows
        const padX = 10;
        const padY = 14;
        const colStep = (b.w - padX * 2) / b.windowCols;
        for (const win of b.windowMask) {
          const wx = bx + padX + win.c * colStep;
          const wy = by + padY + win.r * 16;
          ctx.fillStyle = win.bright ? b.neon : 'rgba(120, 140, 255, 0.22)';
          ctx.globalAlpha = win.bright ? 0.65 : 0.4;
          ctx.fillRect(wx, wy, Math.max(4, colStep - 5), 7);
        }
        ctx.globalAlpha = 1;

        // Holographic billboard / neon sign
        if (b.hasSign) {
          ctx.fillStyle = b.neon;
          ctx.globalAlpha = 0.85;
          ctx.fillRect(bx + 6, by + b.signY, b.w - 12, b.signH);
          ctx.globalAlpha = 0.2;
          ctx.fillRect(bx + 2, by + b.signY - 4, b.w - 4, b.signH + 8);
          ctx.globalAlpha = 1;
        }
      }
    });

    // 7. Distant flying traffic streaks
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (const s of this.trafficStreaks) {
      const sx = ((s.x - cameraX * 0.3) % this.tileWidth + this.tileWidth) % this.tileWidth;
      if (sx > width + 80) continue;
      const sy = height * s.yRatio;
      ctx.strokeStyle = s.color;
      ctx.globalAlpha = 0.55;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(sx, sy);
      ctx.lineTo(sx + s.len, sy);
      ctx.stroke();
    }
    ctx.restore();

    // 8. Near industrial silhouettes
    this._renderLayer(ctx, width, height, cameraX * 0.45, (offsetX) => {
      for (const n of this.nearStructures) {
        const nx = n.x - offsetX;
        if (nx + n.w < -40 || nx > width + 40) continue;
        const ny = height * 0.88 - n.h;
        ctx.fillStyle = '#070518';
        ctx.fillRect(nx, ny, n.w, n.h + 150);
        ctx.fillStyle = n.neon;
        ctx.globalAlpha = 0.28;
        ctx.fillRect(nx, ny, n.w, 2);
        ctx.globalAlpha = 1;
      }
    });

    // 9. Atmospheric purple haze at bottom
    const haze = ctx.createLinearGradient(0, height * 0.65, 0, height);
    haze.addColorStop(0, 'rgba(20, 10, 48, 0)');
    haze.addColorStop(1, 'rgba(18, 8, 44, 0.72)');
    ctx.fillStyle = haze;
    ctx.fillRect(0, height * 0.65, width, height * 0.35);
  }

  _renderLayer(ctx, width, _baseY, scrollX, drawFn) {
    const mod = ((scrollX % this.tileWidth) + this.tileWidth) % this.tileWidth;
    drawFn(mod);
    if (mod + width > this.tileWidth) {
      drawFn(mod - this.tileWidth);
    }
  }
}
