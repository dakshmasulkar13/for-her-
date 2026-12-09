(function (global) {
  "use strict";

  // Custom 7-row high-precision pixel bitmap font for old-school LED dot-matrix signboard
  // Exact text required: "SHOW cheekupeeku <3"
  const GLYPHS_7ROW = {
    "S": [
      "011110",
      "100001",
      "100000",
      "011110",
      "000001",
      "100001",
      "011110"
    ],
    "H": [
      "100001",
      "100001",
      "100001",
      "111111",
      "100001",
      "100001",
      "100001"
    ],
    "O": [
      "011110",
      "100001",
      "100001",
      "100001",
      "100001",
      "100001",
      "011110"
    ],
    "W": [
      "1000001",
      "1000001",
      "1000001",
      "1001001",
      "1010101",
      "1100011",
      "1000001"
    ],
    " ": [
      "0000",
      "0000",
      "0000",
      "0000",
      "0000",
      "0000",
      "0000"
    ],
    "c": [
      "00000",
      "00000",
      "01110",
      "10001",
      "10000",
      "10001",
      "01110"
    ],
    "h": [
      "10000",
      "10000",
      "10110",
      "11001",
      "10001",
      "10001",
      "10001"
    ],
    "e": [
      "00000",
      "00000",
      "01110",
      "10001",
      "11111",
      "10000",
      "01110"
    ],
    "k": [
      "10000",
      "10000",
      "10010",
      "10100",
      "11000",
      "10100",
      "10010"
    ],
    "u": [
      "00000",
      "00000",
      "10001",
      "10001",
      "10001",
      "10011",
      "01101"
    ],
    "p": [
      "00000",
      "00000",
      "11110",
      "10001",
      "11110",
      "10000",
      "10000"
    ],
    "<": [
      "00010",
      "00100",
      "01000",
      "10000",
      "01000",
      "00100",
      "00010"
    ],
    "3": [
      "01110",
      "10001",
      "00001",
      "00110",
      "00001",
      "10001",
      "01110"
    ]
  };

  class LEDSignboard {
    constructor() {
      this.message = "SHOW cheekupeeku <3";
      this.rows = 11; // Top/bottom bezel padding rows + 7 active text rows
      this.textStartRow = 2;
      this.matrix = [];
      this.matrixCols = 0;

      this.width = window.innerWidth;
      this.height = window.innerHeight;

      this.pitch = 16;
      this.bulbRadius = 5.2;
      this.visibleCols = 60;
      this.scrollOffsetCols = 0;
      this.scrollSpeedColsPerSec = 17.5; // Fast enough to feel energetic, readable on mobile & desktop
      this.passesCompleted = 0;
      this.targetPasses = 2;
      this.done = false;

      this.litBulbSprite = null;
      this.brightBulbSprite = null;
      this.dimBulbSprite = null;

      this.buildTextMatrix();
    }

    buildTextMatrix() {
      const charGap = 2; // Empty bulb columns between letters
      const cols = [];

      for (let c = 0; c < this.message.length; c++) {
        const ch = this.message[c];
        const glyph = GLYPHS_7ROW[ch] || GLYPHS_7ROW[" "];
        const glyphWidth = glyph[0].length;

        for (let gx = 0; gx < glyphWidth; gx++) {
          const colArr = new Uint8Array(this.rows);
          for (let gy = 0; gy < 7; gy++) {
            colArr[this.textStartRow + gy] = glyph[gy][gx] === "1" ? 1 : 0;
          }
          cols.push(colArr);
        }

        if (c < this.message.length - 1) {
          for (let g = 0; g < charGap; g++) {
            cols.push(new Uint8Array(this.rows));
          }
        }
      }

      this.matrix = cols;
      this.matrixCols = cols.length;
    }

    resize(width, height) {
      this.width = width;
      this.height = height;

      // Scale LED pitch and bulb diameter so individual circular bulbs & spacing are unmistakable
      const isPortrait = height > width;
      if (isPortrait) {
        this.pitch = Math.max(8, Math.min(13, Math.floor(width / 34)));
      } else {
        this.pitch = Math.max(12, Math.min(19, Math.floor(width / 62)));
      }

      this.bulbRadius = this.pitch * 0.34; // Leaves clear physical gap between bulbs
      this.visibleCols = Math.ceil(width / this.pitch) + 2;

      this.buildBulbSprites();
    }

    buildBulbSprites() {
      const r = this.bulbRadius;
      const glowPad = Math.ceil(r * 2.8);
      const size = Math.ceil((r + glowPad) * 2);
      const mid = size / 2;

      // 1. Standard illuminated dusty rose LED bulb
      this.litBulbSprite = this.createBulbCanvas(size, mid, r, "#C88A9F", "#E6B8C7", "rgba(200, 138, 159, 0.75)", r * 1.9);

      // 2. High-brightness soft pink LED bulb (for natural bulb-to-bulb voltage variance)
      this.brightBulbSprite = this.createBulbCanvas(size, mid, r, "#E6B8C7", "#FFFFFF", "rgba(230, 184, 199, 0.85)", r * 2.2);

      // 3. Unlit physical LED housing (very faint muted rose/dark glass dot so the grid reads like real hardware)
      const offCanvas = document.createElement("canvas");
      const offSize = Math.ceil(r * 2 + 4);
      offCanvas.width = offSize;
      offCanvas.height = offSize;
      const octx = offCanvas.getContext("2d");
      octx.fillStyle = "rgba(167, 111, 133, 0.11)";
      octx.beginPath();
      octx.arc(offSize / 2, offSize / 2, r * 0.88, 0, Math.PI * 2);
      octx.fill();
      this.dimBulbSprite = offCanvas;
    }

    createBulbCanvas(size, mid, r, bodyColor, coreColor, glowColor, blur) {
      const c = document.createElement("canvas");
      c.width = size;
      c.height = size;
      const ctx = c.getContext("2d");

      // Outer LED halo
      ctx.save();
      ctx.shadowColor = glowColor;
      ctx.shadowBlur = blur;
      ctx.fillStyle = bodyColor;
      ctx.beginPath();
      ctx.arc(mid, mid, r, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      // Inner diode hotspot
      ctx.fillStyle = coreColor;
      ctx.beginPath();
      ctx.arc(mid, mid, r * 0.42, 0, Math.PI * 2);
      ctx.fill();

      return c;
    }

    start() {
      this.resize(this.width, this.height);
      // Start off the right edge so the text enters cleanly from the far right
      this.scrollOffsetCols = -this.visibleCols;
      this.passesCompleted = 0;
      this.done = false;

      // Adapt scroll speed to screen column count so crossing time feels consistent on phone & desktop
      this.scrollSpeedColsPerSec = Math.max(15, this.visibleCols * 0.34);
    }

    update(dt) {
      if (this.done) return;

      this.scrollOffsetCols += this.scrollSpeedColsPerSec * dt;

      // Complete pass when the entire message exits the left side
      if (this.scrollOffsetCols > this.matrixCols + 4) {
        this.passesCompleted += 1;
        if (this.passesCompleted >= this.targetPasses) {
          this.done = true;
        } else {
          // Seamless loop re-entering from far right
          this.scrollOffsetCols = -this.visibleCols;
        }
      }
    }

    render(ctx, timeSec) {
      const pitch = this.pitch;
      const totalHeight = this.rows * pitch;
      const startY = Math.floor((this.height - totalHeight) * 0.5);

      const totalGridWidth = this.visibleCols * pitch;
      const startX = Math.floor((this.width - totalGridWidth) * 0.5);

      // Subtle hardware refresh flicker (60Hz power ripple simulation)
      const globalFlicker = 0.93 + 0.07 * Math.sin(timeSec * 47.0) * Math.cos(timeSec * 19.0);

      // Thin horizontal housing rails above and below the LED matrix (no gradients, pure minimal lines)
      ctx.save();
      ctx.strokeStyle = "rgba(167, 111, 133, 0.22)";
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(0, startY - pitch * 0.65);
      ctx.lineTo(this.width, startY - pitch * 0.65);
      ctx.moveTo(0, startY + totalHeight + pitch * 0.65);
      ctx.lineTo(this.width, startY + totalHeight + pitch * 0.65);
      ctx.stroke();
      ctx.restore();

      const baseColIndex = Math.floor(this.scrollOffsetCols);
      const subPixelShift = (this.scrollOffsetCols - baseColIndex) * pitch;

      for (let col = -1; col <= this.visibleCols; col++) {
        const msgCol = baseColIndex + col;
        const x = startX + col * pitch - subPixelShift + pitch * 0.5;

        if (x < -pitch || x > this.width + pitch) continue;

        const hasData = msgCol >= 0 && msgCol < this.matrixCols;
        const columnData = hasData ? this.matrix[msgCol] : null;

        for (let row = 0; row < this.rows; row++) {
          const y = startY + row * pitch + pitch * 0.5;
          const isLit = columnData && columnData[row] === 1;

          if (isLit) {
            // Deterministic per-bulb brightness & micro-flicker variation
            const seed = (msgCol * 31 + row * 17) & 255;
            const bulbPulse = 0.86 + 0.14 * Math.sin(timeSec * 14 + seed);
            const alpha = Math.min(1, globalFlicker * bulbPulse);

            const sprite = (seed % 5 === 0) ? this.brightBulbSprite : this.litBulbSprite;
            ctx.save();
            ctx.globalAlpha = alpha;
            ctx.drawImage(sprite, x - sprite.width * 0.5, y - sprite.height * 0.5);
            ctx.restore();
          } else {
            ctx.drawImage(
              this.dimBulbSprite,
              x - this.dimBulbSprite.width * 0.5,
              y - this.dimBulbSprite.height * 0.5
            );
          }
        }
      }
    }
  }

  global.LEDSignboard = LEDSignboard;
})(window);
