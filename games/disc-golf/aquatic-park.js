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
export const AQUATIC_PARK = {
  name: "Aquatic Park",
  holes: [
    { par: 3, feet: 305, pin: "B", dogleg: { at: 0.52, right: 43 }, water: "right", creek: false },
    { par: 3, feet: 279, pin: "A", dogleg: null, water: null, creek: true },
    { par: 3, feet: 261, pin: "A", dogleg: { at: 0.49, right: 31 }, water: "right", creek: true },
    { par: 3, feet: 270, pin: "B", dogleg: { at: 0.26, right: 39 }, water: "right", creek: true },
    { par: 3, feet: 354, pin: "B", dogleg: { at: 0.5, right: -27, shoreTrees: "half" }, water: "right", creek: false, shoreTrees: "half" },
    { par: 3, feet: 299, pin: "D", dogleg: null, water: "right", creek: true, shoreTrees: "all" },
    { par: 3, feet: 303, pin: "A", dogleg: null, water: "right", creek: true },
    { par: 3, feet: 294, pin: "A", dogleg: null, water: "carry", creek: false },
    { par: 3, feet: 283, pin: "B", dogleg: null, water: "right", creek: false },
    { par: 3, feet: 248, pin: "A", dogleg: null, water: "carry", creek: false },
    { par: 3, feet: 395, pin: "B", dogleg: null, water: "left", creek: false },
    { par: 3, feet: 350, pin: "A", dogleg: { at: 0.82, right: 4, shoreTrees: "all" }, water: "left", creek: false, shoreTrees: "all" },
    { par: 3, feet: 320, pin: "B", dogleg: null, water: "left", creek: true, shoreTrees: "few" },
    { par: 3, feet: 254, pin: "A", dogleg: null, water: "left", creek: true, shoreTrees: "few" },
    { par: 3, feet: 348, pin: "A", dogleg: { at: 0.3, right: -13, shoreTrees: "few" }, water: "left", creek: false, shoreTrees: "few" },
    { par: 3, feet: 395, pin: "B", dogleg: null, water: "left", creek: true, shoreTrees: "all" },
    { par: 3, feet: 290, pin: "A", dogleg: null, water: null, creek: true, shoreTrees: "all" },
    { par: 3, feet: 195, pin: "A", dogleg: null, water: "carry", creek: false, guard: "right" },
  ],
};
