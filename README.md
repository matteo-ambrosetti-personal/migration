# Flyway

A third-person 3D browser game. You are one of ten real migratory birds: break out of the egg, learn to eat, call and fly, make friends, find food, escape hunters, then fly the real migration route stop by stop and come home.

## Play or build

```
npm install
npm run dev      # http://localhost:8123
npm run build    # one self-contained file: dist/index.html
```

`dist/index.html` needs no server and no network. To put the game on a website, copy that one file.

## Controls

| Key | Action |
| --- | --- |
| W, S | Fast, slow or hover. On the ground: walk |
| A, D | Turn |
| Mouse | Look and steer (click the view first) |
| Space | Take off, climb |
| Shift | Dive. On the ground: walk softly |
| E | Eat, catch, perch |
| Q | Call, and answer other birds |
| F | The bird's own defence |
| Esc or P | Pause |

Touch screens get a stick and buttons.

## Where things are

- `src/data/roster.json`: the approved facts for each bird, with sources and what is only an estimate
- `src/data/stories.js`: the story, stops, missions and flights of each bird
- `src/data/looks.js`, `flight.js`, `biomes.js`, `foods.js`, `npcs.js`: plumage, movement, places, food, neighbours
- `src/main.js`: chapters, menus, saving
- `src/game/`: nest chapters, missions, migration flights, animals, camera, sound
- `src/gfx/`: bird models, plants, ground, water, sky

## Tests

```
npm test                               # data and stories agree
npm run test:play -- osprey            # a test player lives one whole life in headless Chromium
npm run test:play -- osprey stop1 stop2 shots 5   # part of it, with pictures
```

The play test needs Playwright. The `#manual` address stops the game's own clock so that the test can step it.

Coastlines: Natural Earth. Fonts: Zilla Slab and Kalam (SIL Open Font License). All bird sounds are synthesised in `src/game/audio.js`; they are not recordings.
