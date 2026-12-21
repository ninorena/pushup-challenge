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
// tee, basket  The latitude and longitude from the caddie book. The course
//         map uses them.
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
    { par: 3, feet: 305, pin: "B", dogleg: { at: 0.52, right: 43 }, water: "right", creek: false, tee: [37.860578, -122.299809], basket: [37.859808, -122.299517], sign: HOLE_1_SIGN, },
    { par: 3, feet: 279, pin: "A", dogleg: null, water: null, creek: true, tee: [37.859811, -122.299239], basket: [37.859089, -122.298914], },
    { par: 3, feet: 261, pin: "A", dogleg: { at: 0.49, right: 31 }, water: "right", creek: true, tee: [37.859433, -122.299377], basket: [37.858841, -122.298919], },
    { par: 3, feet: 270, pin: "B", dogleg: { at: 0.26, right: 39 }, water: "right", creek: true, tee: [37.858724, -122.299107], basket: [37.858129, -122.298639], },
    { par: 3, feet: 354, pin: "B", dogleg: { at: 0.5, right: -27, shoreTrees: "half" }, water: "right", creek: false, shoreTrees: "half", tee: [37.857167, -122.298133], basket: [37.856207, -122.298188], },
    { par: 3, feet: 299, pin: "D", dogleg: null, water: "right", creek: true, shoreTrees: "all", tee: [37.856286, -122.29803], basket: [37.855528, -122.297636], },
    { par: 3, feet: 303, pin: "A", dogleg: null, water: "right", creek: true, tee: [37.855319, -122.297477], basket: [37.854504, -122.297259], },
    { par: 3, feet: 294, pin: "A", dogleg: null, water: "carry", creek: false, tee: [37.854365, -122.297257], basket: [37.85356, -122.297333], },
    { par: 3, feet: 283, pin: "B", dogleg: null, water: "right", creek: false, tee: [37.853343, -122.297099], basket: [37.852565, -122.297082], },
    { par: 3, feet: 248, pin: "A", dogleg: null, water: "carry", creek: false, tee: [37.851544, -122.296925], basket: [37.852204, -122.296709], },
    { par: 3, feet: 395, pin: "B", dogleg: null, water: "left", creek: false, tee: [37.852333, -122.297019], basket: [37.853403, -122.296797], },
    { par: 3, feet: 350, pin: "A", dogleg: { at: 0.82, right: 4, shoreTrees: "all" }, water: "left", creek: false, shoreTrees: "all", tee: [37.853227, -122.296959], basket: [37.854187, -122.296966], },
    { par: 3, feet: 320, pin: "B", dogleg: null, water: "left", creek: true, shoreTrees: "few", tee: [37.8544, -122.297039], basket: [37.855259, -122.297276], },
    { par: 3, feet: 254, pin: "A", dogleg: null, water: "left", creek: true, shoreTrees: "few", tee: [37.855375, -122.29732], basket: [37.856035, -122.297607], },
    { par: 3, feet: 348, pin: "A", dogleg: { at: 0.3, right: -13, shoreTrees: "few" }, water: "left", creek: false, shoreTrees: "few", tee: [37.856254, -122.297776], basket: [37.857188, -122.298011], },
    { par: 3, feet: 395, pin: "B", dogleg: null, water: "left", creek: true, shoreTrees: "all", tee: [37.857572, -122.298331], basket: [37.858653, -122.298456], },
    { par: 3, feet: 290, pin: "A", dogleg: null, water: null, creek: true, shoreTrees: "all", tee: [37.858524, -122.29862], basket: [37.859317, -122.298715], },
    { par: 3, feet: 195, pin: "A", dogleg: null, water: "carry", creek: false, guard: "right", tee: [37.858951, -122.299172], basket: [37.85948, -122.299286], },
  ],
};
