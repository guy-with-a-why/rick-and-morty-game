# The Garage

An unofficial, first-person *Rick and Morty* fan game. Explore the Smith house with Morty, wander down the street, or open a portal to the underground lab. Try switching off Jerry’s TV and see how long it stays off.

## Play locally

Use Node.js 22.23 or newer and npm to run the local server. The game requires WebGL 2. Play with a keyboard and mouse in desktop Chrome or with touch controls in landscape on a phone or tablet.

```sh
npm ci
npm run dev
```

To test on a phone on the same trusted Wi-Fi network, run `npm run dev -- --host 0.0.0.0` and open Vite’s Network URL on the phone.

### Touch controls

Turn the device sideways and tap **Enter garage**. Drag the left stick to walk and push it to the edge to sprint. Swipe the scene to look around.

- Tap **Portal** while aiming at a clear wall to visit the lab. For a local pair, tap **Link** on the first wall and **Portal** on the second. **Clear** closes portals.
- Tap **Use** to interact with nearby objects and **Jump** to jump.
- Tap **Item** to switch equipment. The primary button changes with the item. Tap **Inspect**, swipe horizontally to turn the item, then tap **Inspect** again to finish.
- The upper-left buttons pause the game, toggle sound and change lighting. Turning upright also pauses play. Rotate back and tap **Resume** to continue.

### Keyboard and mouse

Open the address Vite prints and click **Enter garage**. Walk toward the open garage door and aim at a clear side wall. When the ring turns green, left-click and walk through. The same portal brings you home.

| Controls | Action |
| --- | --- |
| WASD · Mouse · Shift · Space | Move, look, sprint, jump |
| Left-click · Right-click · R | Open a portal, link two local walls, clear portals |
| E | Interact with doors, switches, TVs and lab equipment |
| Mouse wheel · Hold F and scroll | Switch items, inspect an item |
| L · Esc | Cycle lighting, pause and release the mouse |
| M | Mute or restore sound |

Sound starts enabled at your last audible volume, or 80% on first play. The loading screen and main menu share a looping theme that fades out when you enter the garage. If your browser blocks autoplay, click anywhere in the game window or press **M** once to start playback. Set the volume in the main menu and press **M** to toggle sound for the current session.

The original sound effects, ambience and title music are synthesized offline. The ready-to-play audio is included in the repository. To regenerate it after editing the synthesis, run `node tools/sound-bank.mjs` with FFmpeg and its libopus encoder installed. Run `npm run build && node tests/audio.mjs` to check playback in Chrome.

Run `npm test` for the unit tests. Run `npm run build && node tests/mobile.mjs` to check touch input and rotation in Chrome mobile emulation. Use `npm run build` to create `dist/` and `npm run preview` to play that build locally.

### Quality gates

CI runs the type check, audit, CodeQL, unit tests with coverage, the smoke test and the spawn budget on GitHub-hosted runners in under five minutes. The gameplay suites run three at a time on the GPU runners for pull requests, and by hand before each release ([ADR 10](docs/adr/0010-gameplay-suites-on-pull-requests.md)). Frame times run alone on a GPU before each release and go in the release notes, but don't block it until the port ([ADR 11](docs/adr/0011-pause-performance-gates-until-the-port.md)). [`docs/baseline.md`](docs/baseline.md) has the numbers to beat.

The Rust port lives in the Cargo workspace in `engine/`. Its own workflow runs rustfmt, Clippy for native and `wasm32` and the tests with a line coverage floor for each crate. Run `node tests/engine-coverage.mjs` for the tests and coverage. It needs `cargo-llvm-cov`. `node engine/build-web.mjs garage-platform-web webgl2` builds the WASM page into `engine/dist/webgl2` with `wasm-bindgen` and `wasm-opt`. CI then runs the smoke test and the spawn budget against it and checks the WASM size against `tests/budget.json`. Every build publishes the `window.telemetry` object in [ADR 13](docs/adr/0013-telemetry-contract.md) for the browser suites.

[ADR 5](docs/adr/0005-host-on-cloudflare-workers.md) puts hosting on Cloudflare Workers static assets. Nothing deploys until the Rust port ([ADR 7](docs/adr/0007-pause-deploys-until-the-port.md)). Set `CROSS_ORIGIN_ISOLATED=1` at build time to serve COOP and COEP headers.

The browser suites use Google Chrome by default. Set `CHROME_CHANNEL=bundled` to use Playwright's headless shell after `npx playwright-core install chromium-headless-shell`. Without a GPU they render on SwiftShader, which is too slow for the gameplay suites. Set `GPU=nvidia` or `GPU=integrated` to render headless on a Linux GPU. `npm run test:perf` samples the full route, and `ENFORCE_FPS=1` fails any scene that misses 60 FPS.

## Credits

**[Rick and Morty](https://press.wbd.com/na/synopses/rick-and-morty-series-description?language_content_entity=en)** was created by **Dan Harmon and Justin Roiland** for Adult Swim. Special thanks to the show’s character designers, background artists and animators for the Smith family and the world around them.

- **Visual inspiration** — [Messenger by Abeto](https://www.commarts.com/webpicks/messenger) and [Pudgy World](https://huddle.pudgypenguins.com/news/pudgy-pudgy-world) inspired the lighting and outlines. Thanks to [Nick Welch](https://nickjwelch.artstation.com/projects/nYLDOK) for his Space Cruiser study and [Mdwyer5](https://www.deviantart.com/mdwyer5) for the control room imagery.
- **Art tools** — [Blender](https://www.blender.org/) for 3D models and OpenAI ImageGen for texture sheets, wall art, lab displays and the social preview.
- **Game technology** — [Three.js](https://threejs.org/) for rendering, [Rapier](https://rapier.rs/) by Dimforge for physics, [TypeScript](https://www.typescriptlang.org/) and [Vite](https://vite.dev/) for the build.
- **Typefaces** — [Barlow Condensed](https://github.com/jpt/barlow) by the Barlow Project authors and [IBM Plex Mono](https://github.com/IBM/plex) by IBM, distributed through [Fontsource](https://fontsource.org/).

## License

The original source code is available under the [MIT License](LICENSE). This grant excludes artwork, models and third-party intellectual property. Libraries and fonts retain their own licenses.

This independent fan project has no affiliation with or endorsement from Adult Swim or Warner Bros. Discovery.
