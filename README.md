# CyberFlap

A one-button flying game. Slip through the gates, collect energy cells, and watch the light change as you go further.

**Play it:** https://murali-lns.github.io/cyberflap-game/

![CyberFlap home screen](docs/home.png)

## How to play

| Input | Action |
|---|---|
| Space, click or tap | Flap |
| P or Esc | Pause and resume |

- Each gate is worth one point. The game slowly gets faster and tighter.
- After 12 gates, some gates start to move. They carry small arrows.
- Six energy cells give you a shield that survives one crash.
- Pick a bird and a world on the home screen. Flight settings has Easy, Medium, Hard, and sliders for your own rules. Custom runs do not count as a best score.

## Run it

Open `index.html` in a browser. There is nothing to install or build.

## How it is made

Plain HTML, CSS and JavaScript. All art is drawn in code on a canvas and all sound is made with Web Audio.

| File | What it does |
|---|---|
| `js/worlds.js` | The three worlds: colours, scenery, gates |
| `js/birds.js` | The four flyers |
| `js/audio.js` | Sound effects and music |
| `js/game.js` | Rules, movement and drawing |
| `js/ui.js` | Screens, input, settings and saved scores |

Rules run 120 times a second whatever the screen's refresh rate, so the game plays at the same speed on every device. Scores stay in your browser.

Fonts: Dela Gothic One, Chakra Petch and Press Start 2P, all under the SIL Open Font License.
