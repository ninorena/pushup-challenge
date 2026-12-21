// The course is based on Aquatic Park Disc Golf Course in Berkeley, California.
// Pars and distances: the "Main" layout on the UDisc course page, read 2026-12-21.
// https://udisc.com/courses/aquatic-park-disc-golf-course-AGAc
// 18 holes, par 54, 5,443 ft. Each hole is a par 3.
//
// `water` marks a hole where reviews say the throw is over water (8 and 18).
// The sources say 6 holes have water in play, but they name only these two.
// No source gives the shape of a hole, so the bend of each fairway is invented.
export const AQUATIC_PARK = {
  name: "Aquatic Park",
  holes: [
    { par: 3, feet: 305 }, { par: 3, feet: 279 }, { par: 3, feet: 261 },
    { par: 3, feet: 270 }, { par: 3, feet: 354 }, { par: 3, feet: 299 },
    { par: 3, feet: 303 }, { par: 3, feet: 294, water: true }, { par: 3, feet: 283 },
    { par: 3, feet: 248 }, { par: 3, feet: 395 }, { par: 3, feet: 350 },
    { par: 3, feet: 320 }, { par: 3, feet: 254 }, { par: 3, feet: 348 },
    { par: 3, feet: 395 }, { par: 3, feet: 290 }, { par: 3, feet: 195, water: true },
  ],
};
