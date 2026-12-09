# FlipIt.gme — Memory Match Game

A dark-themed progressive 7-level emoji memory match game (`3×3` up to `9×9`) with 3D card-flip animations, AXON GPU particle background, and a live global leaderboard powered by Supabase.

## How to Play

1. Enter your username to start at **Level 1 (`3×3`)**.
2. Flip two cards at a time to match all emoji pairs on each board (odd-sized boards `3×3`, `5×5`, `7×7`, and `9×9` include a pre-cleared `✦` center core).
3. Progress through all **7 levels** (`3×3` → `4×4` → `5×5` → `6×6` → `7×7` → `8×8` → `9×9`).
4. Completing Level 7 saves your cumulative moves and time to the **Global Leaderboard**.

## How to Run

Open `index.html` in any modern web browser (or visit the live GitHub Pages link).

## Features

- 7 progressive grid levels (`3×3` through `9×9`) drawing from 40 distinct emojis
- Smooth CSS 3D flip animation (`rotateY(180deg)`)
- AXON-style `three.js` GPU particle cloud and fluid simulation reacting to cursor and card flips
- Player username prompt and live global Top 10 leaderboard via Supabase
