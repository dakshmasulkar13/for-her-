(function (global) {
  "use strict";

  const PALETTE = [
    { fill: "#C88A9F", glow: "rgba(200, 138, 159, 0.45)" }, // Primary: Dusty rose
    { fill: "#E6B8C7", glow: "rgba(230, 184, 199, 0.50)" }, // Secondary: Soft pink
    { fill: "#A76F85", glow: "rgba(167, 111, 133, 0.40)" }  // Accent: Muted rose
  ];

  class NumberParticle {
    constructor(x, y, size, colorObj, value) {
      this.x = x;
      this.y = y;
      this.vx = (Math.random() - 0.5) * 35;
      this.vy = 60 + Math.random() * 140;
      this.ax = 0;
      this.ay = 140 + Math.random() * 120; // Gravity acceleration

      this.size = size;
      this.radius = size * 0.46; // Collision radius matched to glyph bounds
      this.mass = Math.max(1, (size / 14) * (size / 14));

      this.value = value !== undefined ? String(value) : String(Math.floor(Math.random() * 10) + 1);
      this.color = colorObj.fill;
      this.glow = colorObj.glow;

      this.alpha = 0.72 + Math.random() * 0.28;
      this.baseAlpha = this.alpha;
      this.rotation = (Math.random() - 0.5) * 0.28;
      this.vRot = (Math.random() - 0.5) * 0.8;

      // Heart formation targets
      this.tx = x;
      this.ty = y;
      this.hasHeartTarget = false;
      this.heartPhaseOffset = Math.random() * Math.PI * 2;
      this.heartLayer = 0; // 0 = outer contour, 1 = inner fill

      // Explosion state
      this.evx = 0;
      this.evy = 0;
      this.decayRate = 0.35 + Math.random() * 0.35;
    }

    resetAtTop(width, initialSpreadHeight = 0) {
      this.x = this.radius + Math.random() * Math.max(10, width - this.radius * 2);
      this.y = initialSpreadHeight > 0
        ? -Math.random() * initialSpreadHeight - this.radius
        : -this.radius * (1.2 + Math.random() * 4);
      this.vx = (Math.random() - 0.5) * 45;
      this.vy = 70 + Math.random() * 165;
      this.ay = 130 + Math.random() * 130;
      this.value = String(Math.floor(Math.random() * 10) + 1);
      this.rotation = (Math.random() - 0.5) * 0.25;
      this.vRot = (Math.random() - 0.5) * 0.7;
    }
  }

  class ParticleSystem {
    constructor() {
      this.particles = [];
      this.width = window.innerWidth;
      this.height = window.innerHeight;
      this.glyphCache = new Map();
      this.cellSize = 36;
      this.grid = new Map();
    }

    getDesiredCount(width, height) {
      const area = width * height;
      // Adaptive count for smooth 60 FPS across mobile & desktop while keeping hundreds of numbers
      if (area < 450000) {
        return 240; // Mobile portrait
      } else if (area < 900000) {
        return 320; // Tablet / small laptop
      }
      return 420;   // Desktop
    }

    init(width, height) {
      this.width = width;
      this.height = height;
      this.particles = [];
      const count = this.getDesiredCount(width, height);
      const isMobile = width < 600;
      const minSize = isMobile ? 10 : 12;
      const maxSize = isMobile ? 21 : 26;

      for (let i = 0; i < count; i++) {
        // Weighted size distribution: many small/medium, fewer large
        const r = Math.pow(Math.random(), 1.35);
        const size = Math.round(minSize + r * (maxSize - minSize));
        const colorObj = PALETTE[i % PALETTE.length];
        const p = new NumberParticle(0, 0, size, colorObj);
        p.resetAtTop(width, height * 1.15);
        this.particles.push(p);
      }
    }

    resize(width, height) {
      this.width = width;
      this.height = height;
    }

    // Pre-render glowing number glyphs on offscreen canvases for crisp 60fps performance
    getGlyphSprite(value, size, color, glow) {
      const bucketSize = Math.round(size);
      const key = `${value}_${bucketSize}_${color}`;
      if (this.glyphCache.has(key)) {
        return this.glyphCache.get(key);
      }

      const pad = Math.ceil(bucketSize * 0.85);
      const dim = bucketSize * 2 + pad * 2;
      const off = document.createElement("canvas");
      off.width = dim;
      off.height = dim;
      const octx = off.getContext("2d");

      octx.save();
      octx.translate(dim / 2, dim / 2);
      octx.font = `600 ${bucketSize}px "Courier New", Courier, monospace`;
      octx.textAlign = "center";
      octx.textBaseline = "middle";

      // Subtle outer glow
      octx.shadowColor = glow;
      octx.shadowBlur = Math.max(6, bucketSize * 0.45);
      octx.fillStyle = color;
      octx.fillText(value, 0, 0);

      // Crisp core pass
      octx.shadowBlur = 0;
      octx.fillStyle = color;
      octx.fillText(value, 0, 0);
      octx.restore();

      this.glyphCache.set(key, off);
      return off;
    }

    resolveCollisions(restitution = 0.62, separationStrength = 0.85) {
      const grid = this.grid;
      grid.clear();
      const cellSize = this.cellSize;
      const list = this.particles;
      const len = list.length;

      // Spatial hashing for O(n) broad-phase collision detection
      for (let i = 0; i < len; i++) {
        const p = list[i];
        if (p.alpha <= 0.01) continue;
        const cx = Math.floor(p.x / cellSize);
        const cy = Math.floor(p.y / cellSize);
        const hash = (cx * 73856093) ^ (cy * 19349663);
        let bucket = grid.get(hash);
        if (!bucket) {
          bucket = [];
          grid.set(hash, bucket);
        }
        bucket.push(i);
      }

      for (let i = 0; i < len; i++) {
        const a = list[i];
        if (a.alpha <= 0.01) continue;
        const cx = Math.floor(a.x / cellSize);
        const cy = Math.floor(a.y / cellSize);

        for (let ox = -1; ox <= 1; ox++) {
          for (let oy = -1; oy <= 1; oy++) {
            const hash = ((cx + ox) * 73856093) ^ ((cy + oy) * 19349663);
            const bucket = grid.get(hash);
            if (!bucket) continue;

            for (let k = 0; k < bucket.length; k++) {
              const j = bucket[k];
              if (j <= i) continue;
              const b = list[j];
              if (b.alpha <= 0.01) continue;

              const dx = b.x - a.x;
              const dy = b.y - a.y;
              const minDist = a.radius + b.radius;
              const distSq = dx * dx + dy * dy;

              if (distSq < minDist * minDist && distSq > 0.0001) {
                const dist = Math.sqrt(distSq);
                const nx = dx / dist;
                const ny = dy / dist;
                const overlap = minDist - dist;

                // Positional correction to prevent excessive overlap
                const totalMass = a.mass + b.mass;
                const invMassA = 1 / a.mass;
                const invMassB = 1 / b.mass;
                const correction = (overlap / (invMassA + invMassB)) * separationStrength;

                a.x -= nx * correction * invMassA;
                a.y -= ny * correction * invMassA;
                b.x += nx * correction * invMassB;
                b.y += ny * correction * invMassB;

                // Relative velocity along collision normal
                const rvx = b.vx - a.vx;
                const rvy = b.vy - a.vy;
                const velAlongNormal = rvx * nx + rvy * ny;

                // Only resolve impulse if particles are moving toward each other
                if (velAlongNormal < 0) {
                  const jImpulse = (-(1 + restitution) * velAlongNormal) / (invMassA + invMassB);
                  const impulseX = jImpulse * nx;
                  const impulseY = jImpulse * ny;

                  a.vx -= impulseX * invMassA;
                  a.vy -= impulseY * invMassA;
                  b.vx += impulseX * invMassB;
                  b.vy += impulseY * invMassB;

                  // Subtle angular spin exchange on impact
                  a.vRot += (nx * rvy - ny * rvx) * 0.003;
                  b.vRot -= (nx * rvy - ny * rvx) * 0.003;
                }
              }
            }
          }
        }
      }
    }

    updateFalling(dt, allowRespawn = true, slowFactor = 1.0) {
      const damping = Math.pow(0.985, dt * 60);
      const w = this.width;
      const h = this.height;

      for (let i = 0; i < this.particles.length; i++) {
        const p = this.particles[i];

        // Apply acceleration & damping
        p.vx = (p.vx + p.ax * dt) * damping;
        p.vy = (p.vy + p.ay * dt * slowFactor) * damping;

        // Terminal velocity cap scaled by slowFactor
        const maxVy = 340 * Math.max(0.22, slowFactor);
        if (p.vy > maxVy) p.vy = maxVy;

        p.x += p.vx * dt * slowFactor;
        p.y += p.vy * dt * slowFactor;
        p.rotation += p.vRot * dt * slowFactor;

        // Soft horizontal wall bounce
        if (p.x < p.radius) {
          p.x = p.radius;
          p.vx = Math.abs(p.vx) * 0.65;
        } else if (p.x > w - p.radius) {
          p.x = w - p.radius;
          p.vx = -Math.abs(p.vx) * 0.65;
        }

        // Continuous spawning from top while falling
        if (p.y - p.radius > h + 20) {
          if (allowRespawn) {
            p.resetAtTop(w, 60);
          } else {
            // Wrap gently to top during transition into heart
            p.y = -p.radius - Math.random() * 40;
            p.x = p.radius + Math.random() * (w - p.radius * 2);
            p.vy *= 0.4;
          }
        }
      }

      this.resolveCollisions(0.64, 0.88);
    }

    updateHeartFormation(dt, elapsedInScene, holdPulsePhase) {
      // Smooth spring attraction toward assigned parametric heart coordinates
      const tNorm = Math.min(1, elapsedInScene / 2.6);
      // Cubic ease-in-out stiffness ramp
      const ease = tNorm < 0.5
        ? 4 * tNorm * tNorm * tNorm
        : 1 - Math.pow(-2 * tNorm + 2, 3) / 2;

      const stiffness = 2.2 + ease * 8.5;
      const damping = Math.pow(0.84 - ease * 0.08, dt * 60);
      const cx = this.width * 0.5;
      const cy = this.height * 0.48;

      // Gentle heartbeat pulse once assembled
      const pulse = 1 + Math.sin(holdPulsePhase * 4.2) * 0.032 * ease + Math.sin(holdPulsePhase * 8.4) * 0.012 * ease;

      for (let i = 0; i < this.particles.length; i++) {
        const p = this.particles[i];

        // Compute pulsed target around heart center
        const relX = p.tx - cx;
        const relY = p.ty - cy;
        const microFloatX = Math.cos(holdPulsePhase * 1.8 + p.heartPhaseOffset) * 1.6 * ease;
        const microFloatY = Math.sin(holdPulsePhase * 2.1 + p.heartPhaseOffset) * 1.6 * ease;

        const targetX = cx + relX * pulse + microFloatX;
        const targetY = cy + relY * pulse + microFloatY;

        const dx = targetX - p.x;
        const dy = targetY - p.y;

        p.vx = (p.vx + dx * stiffness * dt) * damping;
        p.vy = (p.vy + dy * stiffness * dt) * damping;

        p.x += p.vx * dt;
        p.y += p.vy * dt;

        // Settle rotation upright for crisp readability inside the heart
        p.rotation *= Math.pow(0.88, dt * 60);

        // Subtle pink illumination shimmer across the heart
        const shimmer = 0.82 + 0.18 * Math.sin(holdPulsePhase * 3.0 + p.heartPhaseOffset);
        p.alpha = p.baseAlpha * (1 - ease) + shimmer * ease;
      }

      // Light separation early in formation, fading out so heart points stay exact
      if (tNorm < 0.65) {
        this.resolveCollisions(0.25, 0.35 * (1 - tNorm / 0.65));
      }
    }

    triggerExplosion() {
      const cx = this.width * 0.5;
      const cy = this.height * 0.48;
      const maxDim = Math.max(this.width, this.height);

      for (let i = 0; i < this.particles.length; i++) {
        const p = this.particles[i];
        let dx = p.x - cx;
        let dy = p.y - cy;
        let dist = Math.sqrt(dx * dx + dy * dy);

        if (dist < 1) {
          const angle = Math.random() * Math.PI * 2;
          dx = Math.cos(angle);
          dy = Math.sin(angle);
          dist = 1;
        }

        const nx = dx / dist;
        const ny = dy / dist;

        // Add organic angular jitter + radial burst speed
        const jitterAngle = (Math.random() - 0.5) * 0.55;
        const cosJ = Math.cos(jitterAngle);
        const sinJ = Math.sin(jitterAngle);
        const dirX = nx * cosJ - ny * sinJ;
        const dirY = nx * sinJ + ny * cosJ;

        const speed = (0.38 + Math.random() * 0.92) * maxDim * 0.85;
        p.vx = dirX * speed;
        p.vy = dirY * speed;
        p.vRot = (Math.random() - 0.5) * 5.5;
        p.alpha = 1.0;
        p.decayRate = 0.28 + Math.random() * 0.32;
      }
    }

    updateExplosion(dt, elapsedInExplosion) {
      // Cinematic slow-motion time dilation curve: fast initial burst -> dreamy drift
      const slowMoScale = Math.max(0.18, Math.exp(-elapsedInExplosion * 1.15));
      const drag = Math.pow(0.93, dt * 60);

      for (let i = 0; i < this.particles.length; i++) {
        const p = this.particles[i];
        if (p.alpha <= 0.005) continue;

        p.vx *= drag;
        p.vy = p.vy * drag + 28 * dt; // Slight downward drift in slow-mo

        p.x += p.vx * dt * slowMoScale;
        p.y += p.vy * dt * slowMoScale;
        p.rotation += p.vRot * dt * slowMoScale;

        // Gradual fade-out after initial burst
        if (elapsedInExplosion > 0.25) {
          p.alpha = Math.max(0, p.alpha - p.decayRate * dt);
        }
      }
    }

    render(ctx) {
      for (let i = 0; i < this.particles.length; i++) {
        const p = this.particles[i];
        if (p.alpha <= 0.01) continue;

        const sprite = this.getGlyphSprite(p.value, p.size, p.color, p.glow);
        ctx.save();
        ctx.globalAlpha = p.alpha;
        ctx.translate(p.x, p.y);
        if (Math.abs(p.rotation) > 0.005) {
          ctx.rotate(p.rotation);
        }
        ctx.drawImage(sprite, -sprite.width * 0.5, -sprite.height * 0.5);
        ctx.restore();
      }
    }
  }

  global.ParticleSystem = ParticleSystem;
})(window);
