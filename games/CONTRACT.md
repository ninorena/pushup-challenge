# Push 1.0: the game contract

> File: game-contract-2026-12-21.md · Date: 2026-12-21 · Written by Claude. Nick has not reviewed it.

Two plans use this file:

- `plan-1.0-disc-golf-scene-2026-12-21.md` builds a game that obeys the contract.
- `plan-1.0-app-2026-12-21.md` builds the app that calls the game.

If a plan needs a change to this contract, stop and ask Nick. Then change this file first.

## The idea

Each circle plays one game. A game only draws numbers. It contains no rules about pushups, targets, tests or seasons. It does not read or write data. The app calculates the numbers and gives them to the game.

This split lets Nick add a new game for a new circle. The rules and the data do not change.

## Where a game is

Each game is a folder in the app repo: `games/<game-id>/`. The game ids in 1.0 are `disc-golf` and `mountain`.

Each folder has an `index.js` file. The file is an ES module with these two exports.

```js
// Draws the game in `container` (an empty HTML element). Returns the controls.
// If the device cannot draw the game, mount returns null and adds nothing to the page.
export function mount(container, state) {
  return {
    update(state) {},  // Draws the new state. Animates the sets that are new.
    destroy() {},      // Stops all timers and removes everything from `container`.
  };
}

// One or two plain sentences that say where the circle is in the game.
// The app always shows this text. It is also the text for screen readers.
export function describe(state) {
  return "Hole 7 of 18. 1 more set to the basket.";
}
```

## The state

The app gives the same object to `mount`, `update` and `describe`.

```js
{
  circle: { id: "c1", name: "Disc golf friends" },
  week:   { from: "2026-12-21", to: "2026-12-27", number: 10 },
  goalSets: 75,          // the sets that finish the week for the circle
  sets: [                // each counted set this week, oldest first
    { person: "Josh", date: "2026-12-21" },
    { person: "Nick", date: "2026-12-21" },
  ],
  players: [             // each active person in the circle, in name order
    { name: "Josh", sets: 1, you: false, medal: null },
    { name: "Nick", sets: 1, you: true, medal: null },   // medal: null, "Bronze", "Silver", "Gold" or "Platinum"
  ],
  feet: 43,              // pushup reps this week. One rep is one foot.
}
```

| Field | Rule |
|---|---|
| `goalSets` | A whole number, 1 or more. The app calculates it. |
| `sets` | Its length can be more than `goalSets`. There is no maximum (Nick, 2026-12-05). |
| `sets[].person` | Always the `name` of one item in `players`. |
| `players[].you` | `true` for the person who uses this device. At most one item. |
| `players[].medal` | The medal of the person this week, or `null`. The app calculates it. A game shows it next to the name and never calculates it. A circle has no medals. |
| `feet` | For text only. A game can show it. A game must not use it for progress. |

## What a game must do

1. Progress comes only from `sets.length` and `goalSets`.
2. When `sets.length` is equal to `goalSets`, the game shows that the week is complete.
3. When `sets.length` is more than `goalSets`, the game continues to show progress for each extra set.
4. When `update` gets a state with more sets than before, the game animates only the new sets.
5. When `update` gets a state with fewer sets (an undo), the game shows the new state with no animation.
6. When a new week starts, the app calls `destroy` and then `mount`.
7. A game shows one main thing to watch (Nick, 2026-12-02).
8. A game uses no network, no `localStorage` and no global variables.
9. A game works at a width of 320 px and in a container of any height from 240 px.
10. If the person set "reduce motion" on the device, the game shows each new state with no animation.
11. A game makes no health claims.
