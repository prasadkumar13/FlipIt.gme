# FlipIt.gme — Memory Match Game

A dark-themed 4×4 emoji memory match card game with smooth 3D card-flip animations, move counter, live timer, and responsive mobile-friendly layout.

## How to Play

1. Click any card to flip it over and start the timer.
2. Click a second card to find its matching emoji pair (`🍕 🚀 🎧 🐙 🌙 🔥 🎲 🍩`).
3. Matching pairs stay face up with a green highlight; mismatched pairs flip back after 800 ms.
4. Match all 8 pairs in as few moves and as little time as possible, or click **Restart** at any time to reshuffle.

## How to Run

Open `index.html` directly in any web browser (no build step or dependencies required).

## Features

- 16 cards (8 randomized emoji pairs) using Fisher-Yates shuffle
- Smooth CSS 3D flip animation (`rotateY(180deg)`)
- Move counter, live timer starting on first click, and win summary banner with **Play Again**
- Click-locking during mismatch checks and protection against double-clicking the same card
- Responsive dark glass UI layered over an AXON-style `three.js` GPU particle cloud and fluid simulation
- Player username prompt and live global Top 10 leaderboard powered by Supabase
