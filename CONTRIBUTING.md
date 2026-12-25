# Contributing

Thanks for helping out. New animals, coats, moves and fixes are all welcome.

## Run it

Open `index.html` in a browser. There is nothing to install or build. `sheet.html` shows every animation from any direction, frame by frame.

## Where things are

| You want to change | Look in |
|---|---|
| Colours, proportions, skeleton, poses | `src/rig.js` |
| The penguin: its body, colours and moves | `src/penguin.js` |
| How the body is drawn in 3D | `src/pet3d.js` |
| Behaviour, mouse, music | `src/main.js` |
| Yarn, background, hearts, stars | `src/scene.js` |
| The sprite sheet page | `sheet.html` and `src/viewer.js` |
| Wallpaper Engine settings and cover picture | `wallpaper/` |
| Pictures in the README | `media/`, filmed by `dev/pictures.mjs` |
| Checks, packaging and other tools | `dev/` |

## Add a new coat for the cat

1. In `src/rig.js`, add a line next to `KINDS.black`, for example `KINDS.ginger = coat({ fur: '#e08a3c', ... })`.
2. Add its name to `NAMES` just below.
3. Add a button to `index.html` and `sheet.html`, next to the other animals.
4. Add it to the `animal` options in `wallpaper/project.json`, so it appears in Wallpaper Engine.

## Add a new kind of animal

A new kind of animal, such as another bird or a fish, gets its own file with its body, colours and moves. `src/penguin.js` is a good example to start from. Add the file to `index.html`, `sheet.html` and the list in `dev/package.mjs`, then follow steps 3 and 4 above. Open an issue first so we can plan it together.

## Before you open a pull request

- Work on a branch, and keep each pull request to one change.
- Look at your change from several directions in `sheet.html`, on both the dark and light background.
- Run the checks if you can (Windows with Node and Microsoft Edge). Start `python -m http.server 5178 --bind 127.0.0.1`, then run `node dev/check.mjs stress`. It should report 0 jumps.
- Only add drawings, sounds and code that you made yourself or are allowed to share. What you add is shared under the project's [MIT license](LICENSE).

## How changes get in

`main` only changes through pull requests:

1. Fork the project, or make a branch if you have access.
2. Open a pull request. An automatic check looks for code errors and makes sure the wallpaper still builds.
3. One other person approves it, and all comments are resolved.
4. It is merged as a single commit, and its branch is deleted.

The live demo updates by itself a minute or so after a merge.

## Publishing a new version (maintainers)

Only the project owner can push version tags. Once `main` is ready:

    git tag v0.2.0
    git push origin v0.2.0

GitHub then builds the Wallpaper Engine zip and publishes it as a release. If the animals look different, first run `node dev/package.mjs --cover` (cover picture) and `node dev/pictures.mjs` (README pictures), then commit the results.
