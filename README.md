![The Quiet](logo.png)

# The Quiet

A 3D zombie survival horror game that runs in the browser. The infected are blind, but they hear everything.

Part 1 has five chapters: Hospital, Road, Cinema, Jungle and Safe zone.

## Run it on your computer

The game must be opened through a small web server, not by double-clicking `index.html`.

```
python -m http.server 8000
```

Then open http://localhost:8000

An internet connection is needed, because three.js loads from a CDN.

## Files

| File | What it holds |
|---|---|
| `index.html` | Menu, HUD and styles |
| `game.js` | Player, combat, infected, camera, controls |
| `view.js` | Phone screen size and rotation |
| `level.js` | Chapter 1: hospital |
| `road.js`, `city.js` | Chapter 2: driving |
| `places.js` | Chapters 3 to 5: cinema, jungle, safe zone |
| `boss.js` | Thornmother and the Longman |
| `guns.js`, `art.js` | Weapons and skins |
| `chars.js`, `model-*.js` | Characters and motion clips |
| `sound.js` | All sounds |
| `kit.js`, `props.js` | Level building parts |

## Controls

Computer: WASD move, Shift run, mouse look, left click attack (hold for heavy), right click aim, Space dodge, E use, B backpack, Q lock on, 1 to 9 weapons.

Phone: drag on the left to move, drag on the right to look, buttons for the rest.

## Credits

Body, outfit and motion clips: Quaternius, CC0.
