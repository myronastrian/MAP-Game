# Pollack’s Treasure Hunt

A small game for Michael Pollack: walk the Pollack Advertising Museum gallery and bring its Baranger displays back to life.

- Touch-first, landscape, runs fully offline. Built as an iPhone home-screen web app.
- No dependencies, no paid assets. All art is drawn in code and all sound is synthesized in code.

## Build

    ./build.sh          # writes dist/

`dist/index.html` is the offline home-screen app (with `manifest.webmanifest` and `sw.js`).
`dist/play.html` is the same game without the app wrapper, for local testing.
`dist/artifact.html` is the preview page published to claude.ai for testing on Mac and in the Claude iOS app.

## Source

- `src/core.js`: constants, input, save
- `src/audio.js`: synthesized sound
- `src/michael.js`: Michael's 8-direction walk
- `src/gallery.js`: room layout (from museum photos), rendering, collision, routing
- `src/casey.js`: Casey Jones close-up
- `src/main.js`: game loop, touch controls, Field Notes
