<div align="center">

<img src="media/hero.webp" width="100%" alt="A grey cat running after the mouse pointer, swiping at it and sitting down">

# Deskimals

Small animals that live on your desktop and chase your mouse.<br>
An interactive wallpaper for [Wallpaper Engine](https://www.wallpaperengine.io).

<a href="https://monabbir-ahmmad.github.io/deskimals/"><img src="media/play.svg" height="44" alt="Play with the demo"></a>
&nbsp;
<a href="https://github.com/Monabbir-Ahmmad/deskimals/releases/latest/download/deskimals-wallpaper-engine.zip"><img src="media/download.svg" height="44" alt="Download for Wallpaper Engine"></a>

</div>

## What they do

<table>
  <tr>
    <td width="33%" align="center"><img src="media/swipe.webp" alt="A fox swiping with its paws"><br><b>Swipe</b><br>when you click</td>
    <td width="33%" align="center"><img src="media/yarn.webp" alt="A corgi batting a ball of yarn"><br><b>Play with yarn</b><br>when you drag and throw it</td>
    <td width="33%" align="center"><img src="media/purr.webp" alt="A grey cat purring, with little hearts"><br><b>Purr</b><br>when you shake the mouse gently</td>
  </tr>
  <tr>
    <td width="33%" align="center"><img src="media/dizzy.webp" alt="A red panda spinning and falling over, seeing stars"><br><b>Get dizzy</b><br>when you shake it hard</td>
    <td width="33%" align="center"><img src="media/dance.webp" alt="A chicken dancing"><br><b>Dance</b><br>when you play music</td>
    <td width="33%" align="center"><img src="media/nap.webp" alt="A husky asleep, curled up"><br><b>Nap</b><br>when you leave them alone</td>
  </tr>
</table>

The [demo](https://monabbir-ahmmad.github.io/deskimals/) works on phones too: drag to lead them, tap to call them over for a swipe, rub to make them purr, and throw the yarn with your finger.

## Pick your animal

<img src="media/animals.png" width="100%" alt="All 17 animals sitting together: cats, dogs, small animals, wild animals and birds">

Some have moves of their own. The hamster and the squirrel sit up to nibble, the chicken and the duck peck and flap, and the bunny hops:

<img src="media/bunny.webp" width="100%" alt="A bunny hopping after the mouse with its ears folded back">

The penguin waddles, then slides on its belly when you make it hurry:

<img src="media/penguin.webp" width="100%" alt="A penguin waddling after the mouse, then diving onto its belly to slide across the screen">

## Install

1. [Download the zip](https://github.com/Monabbir-Ahmmad/deskimals/releases/latest/download/deskimals-wallpaper-engine.zip) and unzip it. You get a folder called `deskimals`.
2. In Steam, right-click Wallpaper Engine, then **Manage**, then **Browse local files**.
3. Move the `deskimals` folder into `projects\myprojects`.
4. Restart Wallpaper Engine and pick **Deskimals** from your installed wallpapers.

**Using two monitors?** Choose **Wallpaper per display** in Wallpaper Engine, so each screen gets its own animal. With a cloned wallpaper, only one of the screens reacts to your mouse.

## Settings

| Setting | What it does |
|---|---|
| Animal | Any of the 17 animals above |
| Background | Dark, light or your own colour |
| Size and speed | From half to double |
| Frame rate | 30, 60 or 90. It starts at 60 |
| Yarn ball | Shows or hides the yarn |
| Dance to music | Lets them dance to whatever is playing |
| Save power while resting | Draws less often while they sit or sleep |

Frame rate is separate from Wallpaper Engine's own limit. Frames always land on whole screen refreshes so the motion stays even, so the real number can differ a little: on a 144 Hz screen, both 60 and 90 become 72.

## Run it from the code

Open `index.html` in a browser. There is nothing to install or build.

- `sheet.html` is the [sprite sheet](https://monabbir-ahmmad.github.io/deskimals/sheet.html): every animation, from any direction, frame by frame.
- To build the Wallpaper Engine folder yourself, you need Node:

      node dev/package.mjs "<Wallpaper Engine folder>/projects/myprojects/deskimals"

## Contributing

New animals, coats, moves and fixes are welcome. Start with [CONTRIBUTING.md](CONTRIBUTING.md).

## License

[MIT](LICENSE). You can use, change and share this, as long as you keep the copyright notice. The characters, drawings and code are original.
