// The course is Aquatic Park Disc Golf Course in Berkeley, California.
// Source: the UDisc caddie book for the "Main" layout (160131), read 2026-12-21.
// 18 holes, par 54, 5,443 ft. Each hole is a par 3.
//
// pin     The basket position that the layout uses.
// dogleg  Where the fairway turns: `at` is the part of the way from the tee
//         to the basket, and `right` is the feet to the right of the straight
//         line (a negative number is to the left). Calculated from the tee,
//         dogleg and basket coordinates in the caddie book.
// water   Where the lagoon is, from the notes of each hole: "right", "left",
//         or "carry" when the throw is over the water. null: the notes name
//         no lagoon. Hole 18 is "carry" from Nick, 2026-12-21.
// guard   A large tree that hangs over the water on that side (Nick, hole 18).
// shoreTrees  Trees on the water side of the fairway (Nick, 2026-12-21): "all",
//         "half" (the first half of the fairway only) or "few" (a few on the
//         first half). No value: no trees on the water side.
// Trees   A mix of kinds, with very few along the railroad (Nick, 2026-12-21).
// creek   The notes name a creek that is out of bounds when it has water.
// sign    What the tee sign of the hole shows, traced by hand on 2026-12-21.
//         Each point is [feet to the right of the line from the tee to the
//         basket, feet along that line from the tee]. `path` is the walking
//         path (grey with yellow borders on the sign). `shore` is the edge of
//         the lagoon. `building` is the restroom. `trees` are [right, along,
//         size, kind]: "e" eucalyptus, "o" oak, "p" pine, "b" bush. Hole 1
//         has no trees on the water side (Nick, 2026-12-21). Only hole 1 has
//         `sign` data now.
const HOLE_1_SIGN = {
  path: [[-82, -29], [-91, 36], [-90, 73], [-82, 110], [-63, 148], [-40, 185], [-25, 222], [-25, 253],
    [-40, 276], [-63, 284], [-100, 276], [-128, 274], [-146, 292], [-148, 362]],
  pathWidth: 14,
  shore: [[26, -29], [28, 36], [40, 101], [35, 129], [20, 171], [17, 222], [21, 292], [23, 362]],
  building: [-55, 89],
  trees: [
    [-40, 8, 1.15, "e"], [-66, 50, 1.0, "e"], [-30, 48, 0.9, "o"], [-30, 88, 1.1, "e"],
    [-36, 122, 1.0, "p"], [-58, 128, 1.2, "e"], [-30, 156, 0.95, "e"], [-24, 192, 0.85, "o"],
    [-78, 190, 1.2, "e"], [-60, 225, 1.1, "e"], [-55, 256, 1.0, "p"], [-95, 150, 1.0, "e"],
    [-118, 95, 0.9, "o"], [-125, 30, 1.1, "e"], [-112, 235, 1.0, "e"], [-30, 324, 1.2, "e"],
    [-75, 318, 1.1, "e"], [4, 348, 1.3, "e"], [-110, 312, 1.0, "p"], [-48, 352, 1.0, "e"],
    [-150, 180, 1.1, "e"], [-18, 20, 0.8, "b"], [-20, 135, 0.7, "b"], [-16, 290, 0.7, "b"],
  ],
};

export const AQUATIC_PARK = {
  name: "Aquatic Park",
  holes: [
    { par: 3, feet: 305, pin: "B", dogleg: { at: 0.52, right: 43 }, water: "right", creek: false, sign: HOLE_1_SIGN, },
    { par: 3, feet: 279, pin: "A", dogleg: null, water: null, creek: true, },
    { par: 3, feet: 261, pin: "A", dogleg: { at: 0.49, right: 31 }, water: "right", creek: true, },
    { par: 3, feet: 270, pin: "B", dogleg: { at: 0.26, right: 39 }, water: "right", creek: true, },
    { par: 3, feet: 354, pin: "B", dogleg: { at: 0.5, right: -27, shoreTrees: "half" }, water: "right", creek: false, shoreTrees: "half", },
    { par: 3, feet: 299, pin: "D", dogleg: null, water: "right", creek: true, shoreTrees: "all", },
    { par: 3, feet: 303, pin: "A", dogleg: null, water: "right", creek: true, },
    { par: 3, feet: 294, pin: "A", dogleg: null, water: "carry", creek: false, },
    { par: 3, feet: 283, pin: "B", dogleg: null, water: "right", creek: false, },
    { par: 3, feet: 248, pin: "A", dogleg: null, water: "carry", creek: false, },
    { par: 3, feet: 395, pin: "B", dogleg: null, water: "left", creek: false, },
    { par: 3, feet: 350, pin: "A", dogleg: { at: 0.82, right: 4, shoreTrees: "all" }, water: "left", creek: false, shoreTrees: "all", },
    { par: 3, feet: 320, pin: "B", dogleg: null, water: "left", creek: true, shoreTrees: "few", },
    { par: 3, feet: 254, pin: "A", dogleg: null, water: "left", creek: true, shoreTrees: "few", },
    { par: 3, feet: 348, pin: "A", dogleg: { at: 0.3, right: -13, shoreTrees: "few" }, water: "left", creek: false, shoreTrees: "few", },
    { par: 3, feet: 395, pin: "B", dogleg: null, water: "left", creek: true, shoreTrees: "all", },
    { par: 3, feet: 290, pin: "A", dogleg: null, water: null, creek: true, shoreTrees: "all", },
    { par: 3, feet: 195, pin: "A", dogleg: null, water: "carry", creek: false, guard: "right", },
  ],
};
