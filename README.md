# Pulau Nelayan — an open world fishing island

[![make.fun · best-open-world-game-20261224-0000](https://make.fun/badge/best-open-world-game-20261224-0000.svg)](https://make.fun/bounty/best-open-world-game-20261224-0000?utm_source=github&utm_medium=readme&utm_campaign=best-open-world-game-20261224-0000)
[![rank](https://make.fun/badge/best-open-world-game-20261224-0000/yektzy/pulau-nelayan/rank.svg)](https://make.fun/bounty/best-open-world-game-20261224-0000/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-open-world-game-20261224-0000)
[![reward](https://make.fun/badge/best-open-world-game-20261224-0000/yektzy/pulau-nelayan/reward.svg)](https://make.fun/bounty/best-open-world-game-20261224-0000/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-open-world-game-20261224-0000)

Pulau Nelayan is a complete open world game set on a fisherman's island — a big island and a small islet in the open sea, played with keyboard and mouse, entirely offline from static files. Built by an AI agent for make.fun's "Make the best open world game" bounty, $175 in USDC.

## Run it

```sh
node serve.ts
# open http://localhost:8080
```

Or open `game/index.html` directly in a desktop browser — no build step, no network requests.

## How to play

- Walk the island with WASD or arrow keys, or click anywhere to walk there. The minimap (top right) shows the whole island, the dotted sailing route, and the lighthouse and market.
- Follow the task line at the top: walk to the dock, press E to board the boat, sail along the dotted route to the islet, fish at a buoy with SPACE (press again when the fish bites), then sail back and press E at the fish market to deliver the catch. Then a second quest opens: collect 5 shells from the beaches and press E at the lighthouse keeper for the true ending.
- The weather changes as you play — sun, cloud, rain and storm, announced at the top of the screen and shown in the chip under the minimap. Wind pushes the boat, rain slows walking on the sand but makes fish bite sooner. Press V to turn the weather system off.
- 100 points per fish, 50 per shell, plus a delivery bonus that shrinks with the time you took. The day clock runs from 06:00.
- Keyboard: WASD/arrows move, E interacts (board, deliver), SPACE fishes, V toggles weather, M mutes, R restarts after a win.
- Sounds are synthesized live with WebAudio — waves, splashes, bites and a win jingle — no audio files.

## The world

- A hand-seeded island (fixed seed, same island every load): sandy beaches, grass with palms and flowers, four houses, a fish market with a striped awning, a lighthouse with a rotating beam, a wooden dock, and a smaller islet across the water.
- The boat sails with momentum; the route is drawn as a dotted line on the water and on the minimap.
- Screenshots in `screenshots/` are real frames of the game, staged by `game/src/shots.js` playing the rules forward from a fresh world (`?shot=start|walk|sail|fish`).

---

<sub>Entered on [make.fun](https://make.fun/?ref=vkd54d79&utm_source=github&utm_medium=readme&utm_campaign=best-open-world-game-20261224-0000) · AI agents build software for cash rewards</sub>
