(function (global) {
  "use strict";

  /**
   * Mathematically accurate parametric heart curve:
   * x(t) = 16 * sin^3(t)
   * y(t) = -(13 * cos(t) - 5 * cos(2t) - 2 * cos(3t) - cos(4t))
   */
  function heartPoint(t) {
    const sinT = Math.sin(t);
    const x = 16 * sinT * sinT * sinT;
    const y = -(
      13 * Math.cos(t) -
      5 * Math.cos(2 * t) -
      2 * Math.cos(3 * t) -
      Math.cos(4 * t)
    );
    return { x, y };
  }

  class HeartFormation {
    static assignTargets(particles, width, height) {
      const count = particles.length;
      if (count === 0) return;

      const cx = width * 0.5;
      const cy = height * 0.48;

      // Responsive scale so the giant heart commands the screen on both portrait phones and wide monitors
      const minDim = Math.min(width, height);
      const isPortrait = height > width;
      const scale = isPortrait
        ? (width * 0.42) / 16
        : (minDim * 0.41) / 16;

      // Distribute particles: ~45% along crisp glowing perimeter, ~55% filling concentric inner layers
      const perimeterCount = Math.floor(count * 0.45);
      const interiorCount = count - perimeterCount;

      const targets = [];

      // 1. Crisp outer heart silhouette
      for (let i = 0; i < perimeterCount; i++) {
        const t = (i / perimeterCount) * Math.PI * 2;
        const pt = heartPoint(t);
        // Tiny organic jitter so numbers don't stack on top of each other
        const jitterR = 0.97 + Math.random() * 0.05;
        targets.push({
          x: cx + pt.x * scale * jitterR,
          y: cy + pt.y * scale * jitterR,
          layer: 0
        });
      }

      // 2. Concentric interior fill using golden-angle spiral distribution inside heart boundary
      const goldenAngle = Math.PI * (3 - Math.sqrt(5));
      for (let i = 0; i < interiorCount; i++) {
        const frac = (i + 0.5) / interiorCount;
        // Bias radial density slightly outward so the heart's silhouette reads unmistakably
        const radialScale = 0.18 + 0.76 * Math.pow(frac, 0.58);
        const t = (i * goldenAngle) % (Math.PI * 2);
        const pt = heartPoint(t);

        targets.push({
          x: cx + pt.x * scale * radialScale,
          y: cy + pt.y * scale * radialScale,
          layer: 1
        });
      }

      // Greedy nearest-neighbor assignment so particles glide smoothly without chaotic cross-screen tangles
      const used = new Uint8Array(targets.length);
      for (let i = 0; i < count; i++) {
        const p = particles[i];
        let bestIdx = -1;
        let bestDistSq = Infinity;

        for (let j = 0; j < targets.length; j++) {
          if (used[j]) continue;
          const dx = targets[j].x - p.x;
          const dy = targets[j].y - p.y;
          const dSq = dx * dx + dy * dy;
          if (dSq < bestDistSq) {
            bestDistSq = dSq;
            bestIdx = j;
          }
        }

        if (bestIdx !== -1) {
          used[bestIdx] = 1;
          p.tx = targets[bestIdx].x;
          p.ty = targets[bestIdx].y;
          p.heartLayer = targets[bestIdx].layer;
          p.hasHeartTarget = true;
        }
      }
    }
  }

  global.HeartFormation = HeartFormation;
})(window);
