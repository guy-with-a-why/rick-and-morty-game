# The Garage

An unofficial, first-person *Rick and Morty* fan game. Explore the Smith house with Morty, wander down the street, or open a portal to the underground lab. Try switching off Jerry’s TV and see how long it stays off.

## Play locally

Use Node.js 22.23 or newer, npm, and desktop Chrome with WebGL 2 and a mouse.

```sh
npm ci
npm run dev
```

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

Run `npm test` for the unit tests. Use `npm run build` to create `dist/` and `npm run preview` to play that build locally.

## Credits

**[Rick and Morty](https://press.wbd.com/na/synopses/rick-and-morty-series-description?language_content_entity=en)** was created by **Dan Harmon and Justin Roiland** for Adult Swim. Special thanks to the show’s character designers, background artists and animators for the Smith family and the world around them.

- **Visual inspiration** — [Messenger by Abeto](https://www.commarts.com/webpicks/messenger) and [Pudgy World](https://huddle.pudgypenguins.com/news/pudgy-pudgy-world) inspired the lighting and outlines. Thanks to [Nick Welch](https://nickjwelch.artstation.com/projects/nYLDOK) for his Space Cruiser study and [Mdwyer5](https://www.deviantart.com/mdwyer5) for the control room imagery.
- **Art tools** — [Blender](https://www.blender.org/) for 3D models and OpenAI ImageGen for texture sheets, wall art, lab displays and the social preview.
- **Game technology** — [Three.js](https://threejs.org/) for rendering, [Rapier](https://rapier.rs/) by Dimforge for physics, [TypeScript](https://www.typescriptlang.org/) and [Vite](https://vite.dev/) for the build.
- **Typefaces** — [Barlow Condensed](https://github.com/jpt/barlow) by the Barlow Project authors and [IBM Plex Mono](https://github.com/IBM/plex) by IBM, distributed through [Fontsource](https://fontsource.org/).

## License

The original source code is available under the [MIT License](LICENSE). This grant excludes artwork, models and third-party intellectual property. Libraries and fonts retain their own licenses.

This independent fan project has no affiliation with or endorsement from Adult Swim or Warner Bros. Discovery.
