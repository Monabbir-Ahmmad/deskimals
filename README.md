# Desk Pet

An interactive wallpaper for Wallpaper Engine. A small grey cat (or a red panda) follows the mouse, swipes when you click, plays with yarn, purrs when you shake gently, gets dizzy when you shake hard, and naps when you stop.

The characters, drawings and code are original.

## Try it

    python -m http.server 5178 --bind 127.0.0.1

- http://127.0.0.1:5178/ is the live preview, with size, speed and FPS controls.
- http://127.0.0.1:5178/sheet.html is the sprite sheet: every animation, any direction, frame by frame, with fine-tune sliders.

Not yet packaged or tested inside Wallpaper Engine.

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
