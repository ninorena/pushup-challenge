# Disc golf

The disc golf game shows the sets of a circle as throws on Aquatic Park Disc Golf Course in Berkeley. One set is one throw. The game obeys `games/CONTRACT.md`.

## How the game is built

| File | What it does |
|---|---|
| `index.js` | Exports `mount` and `describe`. It connects the rules to the scene, and shows the sign and the scorecard. |
| `course.js` | The rules: holes, pars, progress, scores and disc colors. Pure functions with no three.js, so `npm test` can test them. |
| `aquatic-park.js` | The data of the 18 holes: pars and lengths from the UDisc caddie book, and `sign` data traced from each tee sign. |
| `scene.js` | The three.js scene: one hole, one disc and one camera. It knows nothing about sets or players. |
| `demo.html` | A page with test data. Add `?goal=54` to the address to play all 18 holes. |

Each point of the `sign` data is in feet: feet to the right of the line from the tee to the basket, and feet along that line. The comment at the top of `aquatic-park.js` gives each field.

three.js is in `vendor/three/`, because the site has no build step.

## How to make a new game

1. Read `games/CONTRACT.md`.
2. Make the folder `games/<game-id>/`.
3. Put the rules in a module with pure functions, as `course.js` does. Write the tests for these rules first.
4. Put the drawing in a different module, as `scene.js` does. The drawing gets numbers only.
5. In `index.js`, export `mount` and `describe`. If the device cannot draw the game, `mount` returns null and adds nothing to the page.
6. Draw a frame only when something moves. Use `requestAnimationFrame`, so that the browser stops the drawing in a hidden tab. Limit the pixel ratio to 2.
7. Make a `demo.html` with test data.
