# Contributing

Thanks for helping out. New animals, coats, moves and fixes are all welcome.

## Run it

Open `index.html` in a browser. There is nothing to install or build. `sheet.html` shows every animation from any direction, frame by frame.

## Where things are

| You want to change | Look in |
|---|---|
| Colours, proportions, skeleton, poses | `src/rig.js` |
| The fox and the dogs | `src/dogs.js` |
| The bunny, hamster, squirrel and raccoon | `src/small-animals.js` |
| The birds, with their own moves | `src/birds.js`, `src/penguin.js` |
| How the body is drawn in 3D | `src/pet3d.js` |
| Behaviour, mouse, touch, music | `src/main.js` |
| The demo's buttons, animal picker and settings | `index.html` and `src/demo.js` |
| Yarn, background, hearts, stars | `src/scene.js` |
| The sprite sheet page | `sheet.html` and `src/viewer.js` |
| Wallpaper Engine settings and cover picture | `wallpaper/` |
| Pictures in the README | `media/`, filmed by `dev/pictures.mjs` |
| Checks, packaging and other tools | `dev/` |

## Add a new coat for the cat

1. In `src/rig.js`, add a line next to `KINDS.black`, for example `KINDS.ginger = coat({ fur: '#e08a3c', ... })`.
2. Add its name to `NAMES` just below.
3. Add it to the `animal` options in `wallpaper/project.json`, so it appears in Wallpaper Engine.

## Add a new kind of animal

A new kind of animal, such as another bird or a fish, gets its own file with its body, colours and moves. Another dog is only a few lines in `src/dogs.js`, and another furry animal fits in `src/small-animals.js`. For something with its own moves, start from `src/birds.js`. Add a new file to `index.html`, `sheet.html` and the list in `dev/package.mjs`, and the animal to the `animal` options in `wallpaper/project.json`. It joins the menus and the group picture by itself. Open an issue first so we can plan it together.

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

## Publishing a new version (project owner)

After every merge that changes the wallpaper, GitHub prepares the next release by itself: the version number, what's new, and the Wallpaper Engine zip. It waits as a draft that nobody else sees.

To publish it, open [Releases](https://github.com/Monabbir-Ahmmad/deskimals/releases), press the pencil next to the draft, then **Publish release**.

- What's new is made from the pull request titles, so give them clear names.
- A title that starts with "Add" raises the middle number (0.1.0 to 0.2.0). Anything else raises the last one (0.1.0 to 0.1.1).
- Changes that don't touch the wallpaper, such as this guide, don't cause a release.

If the animals look different, first run `node dev/package.mjs --cover` (cover picture) and `node dev/pictures.mjs` (README pictures), then commit the results.
