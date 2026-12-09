# cheekupeeku — Digital Love Show

An experimental digital art installation and old-school dot-matrix LED signboard animation built with pure HTML5 Canvas, CSS3, and Vanilla JavaScript.

## Sequence Overview
1. **The Black Screen** (`1.5s`): Pure `#000000` fullscreen canvas with zero UI clutter.
2. **Falling Numbers** (`~6.2s`): Hundreds of glowing dusty rose (`#C88A9F`), soft pink (`#E6B8C7`), and muted rose (`#A76F85`) digits (`1–10`) falling with gravity, velocity damping, and spatial-hash elastic collisions.
3. **Parametric Heart Formation** (`~4.7s`): Particles decelerate and glide smoothly into a mathematically exact parametric heart curve (`x = 16 sin³(t)`, `y = 13 cos(t) - 5 cos(2t) - 2 cos(3t) - cos(4t)`) with a gentle heartbeat pulse.
4. **Slow-Motion Heart Explosion** (`~2.9s`): Radial burst with time-dilated physics and gradual fade back to pure black.
5. **Dot-Matrix LED Signboard**: Custom 7-row circular LED bulb matrix scrolling `"SHOW cheekupeeku <3"` from right to left with realistic diode glow and subtle refresh flicker.
6. **Final Screen**: Minimal fade-in message centered on pure black: `reply since i havent made data base hehe :)`.

## How to Run in VS Code
1. Extract `cheekupeeku.zip` and open the `cheekupeeku` folder in **VS Code**.
2. Install the **Live Server** extension (by Ritwick Dey) if you don't already have it.
3. Right-click `index.html` and select **Open with Live Server** (or open `index.html` directly in any desktop or mobile browser—no server, internet connection, or build step is required).
