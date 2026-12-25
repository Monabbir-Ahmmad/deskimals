# Desk Pet

An interactive wallpaper for Wallpaper Engine. A small cat (grey, black or white) or a red panda follows the mouse, swipes when you click, plays with yarn, purrs when you shake gently, gets dizzy when you shake hard, and naps when you stop.

The characters, drawings and code are original.

## Try it

    python -m http.server 5178 --bind 127.0.0.1

- http://127.0.0.1:5178/ is the live preview, with size, speed and FPS controls.
- http://127.0.0.1:5178/sheet.html is the sprite sheet: every animation, any direction, frame by frame, with fine-tune sliders.

Opening `index.html` directly works too.

## Put it in Wallpaper Engine

    node dev/package.mjs "<Wallpaper Engine folder>/projects/myprojects/desk_pet"

This writes only what the wallpaper needs (about 110 KB) and refuses to touch a folder that holds something else. It then shows up in Wallpaper Engine as "Desk Pet".

To stay light, it redraws only the patch around the pet, and slows to 60 pictures a second while sitting and 30 while asleep ("Save power while resting").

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
