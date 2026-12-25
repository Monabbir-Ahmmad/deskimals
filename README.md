# Deskimals

**[Play with the live demo](https://monabbir-ahmmad.github.io/deskimals/)** or browse the [sprite sheet](https://monabbir-ahmmad.github.io/deskimals/sheet.html).

<img src="cover.jpg" width="320" alt="A white, a grey and a black cat sitting together">

Small animals that live on your desktop: an interactive wallpaper for Wallpaper Engine. They follow the mouse, swipe when you click, play with yarn, purr when you shake gently, get dizzy when you shake hard, and nap when you stop.

**Animals so far:** grey cat, black cat, white cat, red panda. More are planned, such as birds and fish.

The characters, drawings and code are original.

## Run it yourself

Open `index.html` in a browser. For development, a small local server also works:

    python -m http.server 5178 --bind 127.0.0.1

- http://127.0.0.1:5178/ is the live preview, with size, speed and FPS controls.
- http://127.0.0.1:5178/sheet.html is the sprite sheet: every animation, any direction, frame by frame, with fine-tune sliders.

## Get it for Wallpaper Engine

**[Download the latest version](https://github.com/Monabbir-Ahmmad/deskimals/releases/latest/download/deskimals-wallpaper-engine.zip)**

1. Unzip it. You get a folder called `deskimals`.
2. In Steam, right-click Wallpaper Engine, then Manage, then Browse local files.
3. Move the `deskimals` folder into `projects\myprojects`.
4. Restart Wallpaper Engine and pick **Deskimals** from your installed wallpapers.

To build that folder from the code instead:

    node dev/package.mjs "<Wallpaper Engine folder>/projects/myprojects/deskimals"

This writes only what the wallpaper needs (about 130 KB) and refuses to touch a folder that holds something else. It then shows up in Wallpaper Engine as "Deskimals".

To stay light, it redraws only the patch around the pet, and slows down while it rests ("Save power while resting").

**Frame rate:** has its own setting, separate from Wallpaper Engine's limit. Pictures always land on whole screen refreshes so they are evenly spaced: on a 144 Hz screen, 60 becomes 72.

**Two monitors:** choose one wallpaper per display. In the clone layout, Wallpaper Engine only passes on the mouse from one screen.

## Files

| File | What it does |
|---|---|
| `rig.js` | The skeleton, all poses, and each animal's proportions and colours. Also holds the older 2D drawing, used only if 3D is unavailable. |
| `pet3d.js` | Draws the pet as one solid 3D shape (WebGL2). |
| `scene.js` | Background, yarn, and small effects. |
| `main.js` | Behaviour, mouse input, music, and the Wallpaper Engine settings. |
| `viewer.js`, `sheet.html` | The sprite sheet viewer. |
| `project.json` | Wallpaper Engine project settings. |
| `dev/` | Checks. Not needed by the wallpaper. |

## Checks

With the preview server running (needs Node and Microsoft Edge):

    node dev/check.mjs stress
    node dev/check.mjs inspect

## Contributing

See [CONTRIBUTING.md](CONTRIBUTING.md).

## License

[MIT](LICENSE). You can use, change and share this, as long as you keep the copyright notice.
