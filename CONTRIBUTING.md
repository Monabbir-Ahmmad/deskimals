# Contributing

Thanks for helping out. New animals, coats, moves and fixes are all welcome.

## Run it

Open `index.html` in a browser. There is nothing to install or build. `sheet.html` shows every animation from any direction, frame by frame.

## Where things are

| You want to change | Look in |
|---|---|
| Colours, proportions, skeleton, poses | `rig.js` |
| How the body is drawn in 3D | `pet3d.js` |
| Behaviour, mouse, music, settings | `main.js` |
| Yarn, background, hearts, stars | `scene.js` |

## Add a new coat for the cat

1. In `rig.js`, add a line next to `KINDS.black`, for example `KINDS.ginger = coat({ fur: '#e08a3c', ... })`.
2. Add its name to `NAMES` just below.
3. Add a button to `index.html` and `sheet.html`, next to the other animals.
4. Add it to the `animal` options in `project.json`, so it appears in Wallpaper Engine.

A new kind of animal, such as a bird or a fish, also needs its own body shape and moves. Open an issue first so we can plan it together.

## Before you open a pull request

- Work on a branch, and keep each pull request to one change.
- Look at your change from several directions in `sheet.html`, on both the dark and light background.
- Run the checks if you can (Windows with Node and Microsoft Edge). Start `python -m http.server 5178 --bind 127.0.0.1`, then run `node dev/check.mjs stress`. It should report 0 jumps.
- Only add drawings, sounds and code that you made yourself or are allowed to share.

## Publishing a new version (maintainers)

Once `main` is ready, push a version tag:

    git tag v1.1.0
    git push origin v1.1.0

GitHub then builds the Wallpaper Engine zip and publishes it as a release. If the animals look different, run `node dev/package.mjs --cover` first and commit the new `cover.jpg`.
