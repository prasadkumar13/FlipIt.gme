# FlipIt.gme — Memory Match Game

![HTML5](https://img.shields.io/badge/HTML5-E34F26?style=flat&logo=html5&logoColor=white)
![CSS3](https://img.shields.io/badge/CSS3-1572B6?style=flat&logo=css3&logoColor=white)
![JavaScript](https://img.shields.io/badge/JavaScript-F7DF1E?style=flat&logo=javascript&logoColor=black)
![Three.js](https://img.shields.io/badge/Three.js-000000?style=flat&logo=three.js&logoColor=white)
![Supabase](https://img.shields.io/badge/Supabase-3FCF8E?style=flat&logo=supabase&logoColor=white)

A dark-themed 4×4 emoji memory match card game with smooth 3D card-flip animations, a live global leaderboard, and an AXON-style GPU particle background that reacts as you play.

## About

FlipIt.gme is Day 7 of the 1000-projects ladder — a browser game you can open and play in seconds, with no install and no build step. Flip two cards, find all 8 emoji pairs in as few moves and as little time as possible, then see where you land on the global Top 10.

## How to Play

1. Enter a username and hit **Play** — your scores save under that name.
2. Click any card to flip it over. The timer starts on your first click.
3. Click a second card: matching pairs stay face up with a green highlight; mismatched pairs flip back after 800 ms.
4. Match all 8 pairs to win. Your moves and time are saved to the global leaderboard, and you can hit **Play Again** or **Restart** at any time to reshuffle.

Card faces: 🍕 🚀 🎧 🐙 🌙 🔥 🎲 🍩 — each exactly twice, shuffled every game with a Fisher-Yates shuffle.

## Features

- 16 cards (8 randomized emoji pairs) with smooth CSS 3D flip animation (`rotateY(180deg)`)
- Move counter and live timer, starting on first click and stopping on the win
- Win banner with final moves + time, save status, and Play Again
- Click-locking while a pair is being checked, and protection against double-clicking the same card
- Username prompt with Change name, so scores always save under the right player
- Global Top 10 leaderboard powered by Supabase — scores ranked by fewest moves, then fastest time, with a Refresh button
- AXON-style background: a three.js GPU particle cloud (131,072 particles on desktop, 16,384 on mobile) with a fluid simulation the cursor stirs
- Responsive dark glass UI — the grid fits a phone screen without scrolling sideways

## How It Works

- **Game logic** — `script.js` tracks flipped cards, locks input during mismatch checks, counts one move per pair attempt, and stops the timer when all 8 pairs are found.
- **Leaderboard** — on a win, the score (`username`, `moves`, `time_seconds`) is posted to the Supabase `scores` table; the Top 10 is fetched ordered by moves ascending, then time ascending.
- **Background** — a fixed full-screen canvas renders the particle cloud behind the game panel; it never blocks clicks or typing, and the render loop pauses when the tab is hidden.

## Tech Stack

- HTML5, CSS3, JavaScript (ES modules, no framework)
- Three.js 0.170 via CDN — GPU particle cloud + fluid simulation
- Supabase (PostgREST) — global leaderboard storage
- No build step, no dependencies to install

## Project Structure

```
FlipIt.gme/
├── index.html   # Game layout, username prompt, board, win banner, leaderboard
├── style.css    # Dark glass UI, 3D card flip, responsive layout
├── script.js    # Game logic, AXON particle background, Supabase leaderboard
└── README.md
```

## How to Run

Open `index.html` directly in any modern web browser. No server, install, or build step needed. An internet connection is needed for the three.js CDN and the live leaderboard.

## Author

**Prasad Kumar Pradhan** — CSE (AI & ML), GITA Autonomous College, Bhubaneswar

- GitHub: [@prasadkumar13](https://github.com/prasadkumar13)
- LinkedIn: [prasad-kumar-b47bb7378](https://www.linkedin.com/in/prasad-kumar-b47bb7378)
