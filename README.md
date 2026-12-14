# Neon Courier

A small, original arcade game built with vanilla HTML, CSS, and JavaScript. Pilot a courier ship through a neon grid, collect data cores, and avoid patrol drones.

## Play

Open `index.html` in a modern browser. No install, account, game assets, or build step is needed.

- **Move:** WASD or arrow keys
- **Pause / resume:** Space
- **Restart:** Start run button
- **Touch:** On-screen directional controls on narrow screens

Your best score is saved in the browser with `localStorage`.

## What this project demonstrates

- Canvas rendering and a `requestAnimationFrame` game loop
- Delta-time movement, spawning, collision detection, and escalating difficulty
- Game states for ready, running, paused, and game over
- Responsive layout and pointer-based mobile controls
- Accessible button labels, keyboard focus styles, and reduced-motion support
- Persistent high scores with a graceful fallback if browser storage is unavailable

## Next improvements

Add a sound toggle, a short tutorial level, more enemy patterns, and a leaderboard backed by an API. Keep the game small and explain the code in a short project walkthrough when adding it to a portfolio.
