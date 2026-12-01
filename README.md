# Nokia Bounce

A faithful browser port of the classic **Nokia "Bounce"** game — the original
"Ball" / "Bounce" that shipped on Nokia Symbian / Java phones.

A ball bounces around a rectangular arena while you steer a paddle at the
bottom. The signature twist of the original: **every time the ball hits your
paddle, the paddle moves faster** — so the game escalates in difficulty the
longer you survive.

## How to run

No build step, no dependencies. Just open `index.html` in any modern browser:

```bash
# option 1: open the file directly
open index.html          # macOS
xdg-open index.html     # Linux

# option 2: serve it locally
python3 -m http.server 8000
# then visit http://localhost:8000
```

## How to play

### Mobile (touch)
- **Drag / swipe** anywhere on the game screen — the paddle follows your
  finger's horizontal position.
- Tap the on-screen **green call key** (or the center D-pad) to **start** a
  game, and the **red end key** to **pause / resume**.
- The page is locked from scrolling while you play.

### Desktop (keyboard)
| Key | Action |
| --- | --- |
| `←` / `→` or `A` / `D` | Move the paddle |
| `Space` or `Enter` | Start / pause / resume |
| `P` or `Esc` | Pause / resume |
| Mouse drag on the screen | Move the paddle |

### Rules
- The ball bounces off the arena walls, the vertical "wire" obstacles, and
  your paddle.
- **Each paddle hit** raises the paddle's speed (the escalating difficulty)
  and adds to your score.
- If the ball falls past the paddle (hits the floor or drops through a hole),
  you **lose a life**. You start with 3 lives.
- Lose all lives → **Game Over**. Your score is saved as a high score
  (`localStorage`).

## Level structure

Faithful to the original's escalating layout. Each level has its own arrangement
of obstacles; the ball and paddle start faster on higher levels.

| Level | Layout |
| --- | --- |
| **1** | Open arena — no obstacles. Learn the paddle. |
| **2** | A single central vertical bar ("wire") the ball must go around. |
| **3** | Multiple vertical bars at different heights. |
| **4** | Bars + a **moving** obstacle that slides across the arena. |
| **5** | A **hole** in the floor the ball must pass through. |
| **6** | Two moving obstacles (one vertical, one horizontal) + a bar. |
| **7+** | Procedurally generated: more bars, more movers, and ever-increasing ball & paddle speed. |

Obstacle types:
- **Vertical bars / "wires"** — static obstacles the ball bounces off.
- **Moving obstacles** — bars that slide back and forth.
- **Holes** — gaps in the floor; the ball can fall through them.

## Files

```
nokia-bounce/
├── index.html   # page structure: phone bezel + canvas + keypad
├── style.css    # Nokia phone aesthetic (monochrome green display)
├── game.js      # all game logic: physics, levels, input, rendering
├── README.md
└── .gitignore
```

## Technical notes

- **Vanilla JS**, no dependencies, no build step.
- **HTML5 Canvas** rendering at a fixed logical resolution (240×320),
  scaled responsively to the device width with crisp pixel rendering.
- Monochrome **Nokia display** look: green-on-dark palette, pixelated.
- Mobile-friendly: `touch-action: none`, `preventDefault` on touch events,
  responsive canvas, works well in portrait on small phones.
- High score persisted via `localStorage`.
