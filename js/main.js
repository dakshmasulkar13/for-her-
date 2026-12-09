(function () {
  "use strict";

  const canvas = document.getElementById("stage");
  const ctx = canvas.getContext("2d", { alpha: false });
  const finalScreen = document.getElementById("final-screen");

  // Scene timeline durations (seconds)
  const SCENE = {
    BLACK_INTRO: 1,
    FALLING_NUMBERS: 2,
    HEART_FORMATION: 3,
    HEART_EXPLOSION: 4,
    LED_SIGNBOARD: 5,
    FINAL_MESSAGE: 6
  };

  const TIMING = {
    BLACK_DURATION: 1.5,        // Scene 1: 1.5s pure black
    FALLING_DURATION: 6.2,      // Scene 2: ~6.2s falling colliding numbers
    HEART_ASSEMBLE: 2.6,        // Scene 3a: Smooth glide into giant heart
    HEART_HOLD: 2.1,            // Scene 3b: Hold glowing pulsing heart for ~2.1s
    EXPLOSION_DURATION: 2.9,    // Scene 4: Slow-motion radial burst & fade to black
    LED_FADE_OUT: 1.0           // Smooth fade after LED signboard completes
  };

  const particles = new window.ParticleSystem();
  const ledBoard = new window.LEDSignboard();

  let currentScene = SCENE.BLACK_INTRO;
  let sceneElapsed = 0;
  let totalElapsed = 0;
  let lastTimestamp = null;
  let dpr = 1;
  let width = window.innerWidth;
  let height = window.innerHeight;
  let ledFadeAlpha = 1;

  function handleResize() {
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    width = window.innerWidth;
    height = window.innerHeight;

    canvas.width = Math.floor(width * dpr);
    canvas.height = Math.floor(height * dpr);
    canvas.style.width = `${width}px`;
    canvas.style.height = `${height}px`;

    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    particles.resize(width, height);
    if (currentScene === SCENE.HEART_FORMATION) {
      window.HeartFormation.assignTargets(particles.particles, width, height);
    }
    if (currentScene === SCENE.LED_SIGNBOARD) {
      ledBoard.resize(width, height);
    }
  }

  function transitionTo(nextScene) {
    currentScene = nextScene;
    sceneElapsed = 0;

    if (nextScene === SCENE.FALLING_NUMBERS) {
      particles.init(width, height);
    } else if (nextScene === SCENE.HEART_FORMATION) {
      window.HeartFormation.assignTargets(particles.particles, width, height);
    } else if (nextScene === SCENE.HEART_EXPLOSION) {
      particles.triggerExplosion();
    } else if (nextScene === SCENE.LED_SIGNBOARD) {
      ledFadeAlpha = 1;
      ledBoard.start();
    } else if (nextScene === SCENE.FINAL_MESSAGE) {
      finalScreen.classList.add("visible");
      finalScreen.setAttribute("aria-hidden", "false");
    }
  }

  function update(dt) {
    sceneElapsed += dt;
    totalElapsed += dt;

    switch (currentScene) {
      case SCENE.BLACK_INTRO: {
        if (sceneElapsed >= TIMING.BLACK_DURATION) {
          transitionTo(SCENE.FALLING_NUMBERS);
        }
        break;
      }

      case SCENE.FALLING_NUMBERS: {
        // Gradually slow down falling particles during the final 1.2s before forming heart
        const slowStart = TIMING.FALLING_DURATION - 1.2;
        let slowFactor = 1.0;
        let allowRespawn = true;

        if (sceneElapsed > slowStart) {
          const t = Math.min(1, (sceneElapsed - slowStart) / 1.2);
          slowFactor = 1.0 - t * 0.65;
          allowRespawn = false;
        }

        particles.updateFalling(dt, allowRespawn, slowFactor);

        if (sceneElapsed >= TIMING.FALLING_DURATION) {
          transitionTo(SCENE.HEART_FORMATION);
        }
        break;
      }

      case SCENE.HEART_FORMATION: {
        const totalHeartTime = TIMING.HEART_ASSEMBLE + TIMING.HEART_HOLD;
        const holdPhase = Math.max(0, sceneElapsed - TIMING.HEART_ASSEMBLE * 0.65);

        particles.updateHeartFormation(dt, sceneElapsed, holdPhase);

        if (sceneElapsed >= totalHeartTime) {
          transitionTo(SCENE.HEART_EXPLOSION);
        }
        break;
      }

      case SCENE.HEART_EXPLOSION: {
        particles.updateExplosion(dt, sceneElapsed);

        if (sceneElapsed >= TIMING.EXPLOSION_DURATION) {
          transitionTo(SCENE.LED_SIGNBOARD);
        }
        break;
      }

      case SCENE.LED_SIGNBOARD: {
        ledBoard.update(dt);

        if (ledBoard.done) {
          ledFadeAlpha = Math.max(0, ledFadeAlpha - dt / TIMING.LED_FADE_OUT);
          if (ledFadeAlpha <= 0) {
            transitionTo(SCENE.FINAL_MESSAGE);
          }
        }
        break;
      }

      case SCENE.FINAL_MESSAGE: {
        // Static minimal black screen with fade-in CSS typography
        break;
      }
    }
  }

  function render() {
    // Pure black background (#000000)
    ctx.fillStyle = "#000000";
    ctx.fillRect(0, 0, width, height);

    if (
      currentScene === SCENE.FALLING_NUMBERS ||
      currentScene === SCENE.HEART_FORMATION ||
      currentScene === SCENE.HEART_EXPLOSION
    ) {
      particles.render(ctx);
    } else if (currentScene === SCENE.LED_SIGNBOARD) {
      ctx.save();
      ctx.globalAlpha = ledFadeAlpha;
      ledBoard.render(ctx, totalElapsed);
      ctx.restore();
    }
  }

  function loop(timestamp) {
    if (lastTimestamp === null) {
      lastTimestamp = timestamp;
    }

    // Clamp dt to 50ms max so tab switching never breaks physics stability
    const dt = Math.min(0.05, (timestamp - lastTimestamp) / 1000);
    lastTimestamp = timestamp;

    update(dt);
    render();

    if (currentScene !== SCENE.FINAL_MESSAGE) {
      requestAnimationFrame(loop);
    }
  }

  window.addEventListener("resize", handleResize, { passive: true });
  window.addEventListener("orientationchange", function () {
    setTimeout(handleResize, 120);
  }, { passive: true });

  // Initialize cleanly into Scene 1 (Black Screen)
  handleResize();
  requestAnimationFrame(loop);
})();
