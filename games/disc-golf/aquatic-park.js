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
//         has no trees on the water side (Nick, 2026-12-21).
//         Each hole has `sign` data (holes 2 to 18 traced 2026-12-22). More
//         fields: `fairway` the points of a fairway that bends, `ponds`
//         polygons of water, `creeks` lines of water `creekWidth` feet wide,
//         `buildings` more than one building, `rails` the feet to the right of
//         the tee at which the railroad is, and `waterSide` -1 when the lagoon
//         is on the left of the shore line. A tree with a fifth item "nick"
//         is one that Nick asked for by name (2026-12-22): it may be on the
//         water side. `reeds` is a list of { outline, height }: a polygon of
//         points filled with reeds `height` units tall (a unit is 8 ft). A
//         disc does not stop in reeds. `bridges` is a list of [from, to]
//         points, each a low footbridge. The length of each hole is from the
//         caddie book. The comment above each hole gives the length on its sign
//         when that is different.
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

// Hole 2: 0.492 ft for each pixel of the trace. Basket A. The sign shows the lagoon on the right; the caddie book notes name none.
const HOLE_2_SIGN = {
  path: [[17, -70], [2, -47], [-25, -33], [-65, -29], [-93, -21], [-108, -5], [-109, 25], [-104, 64], [-94, 102], [-80, 129], [-73, 158], [-71, 183], [-61, 206], [-47, 228], [-34, 256], [-25, 284], [-21, 318], [-23, 349], [-26, 359]],
  shore: [[58, -78], [72, -11], [81, 48], [88, 101], [76, 126], [56, 143], [53, 183], [60, 222], [70, 250], [90, 276], [114, 297], [128, 329]],
  pathWidth: 14,
  creeks: [[[-129, 217], [-100, 228], [-62, 239], [-39, 244], [2, 259], [33, 265], [62, 263], [74, 257]], [[-78, 364], [-63, 336], [-44, 308], [-33, 286]]],
  trees: [
    [-43, 187, 1.2, "e"], [-124, 153, 1.0, "e"], [-134, 80, 1.1, "e"], [-80, 49, 1.0, "o"],
    [-138, 31, 1.1, "e"], [-98, 183, 1.0, "o"], [-108, 260, 1.0, "p"], [-37, 136, 1.0, "e"],
    [-32, 60, 0.7, "b"], [-14, 232, 0.7, "b"], [-8, 311, 1.0, "e"], [-75, 304, 1.0, "e"],
    [-58, 5, 1.0, "e"], [50, 192, 2.6, "o", "nick"],
  ],
};

// Hole 3: 0.468 ft for each pixel of the trace. Basket A. Straight: the caddie book dogleg (31 ft right) is at the edge of the water on the sign.
const HOLE_3_SIGN = {
  path: [[-160, 33], [-146, 68], [-130, 97], [-108, 124], [-88, 157], [-76, 188], [-69, 220], [-66, 253], [-64, 287], [-58, 320], [-47, 350], [-30, 374], [-13, 398]],
  shore: [[15, -25], [9, 17], [-13, 54], [-13, 83], [-2, 119], [17, 152], [41, 174], [68, 189], [85, 208], [93, 240], [100, 277], [104, 320], [114, 356]],
  pathWidth: 14,
  creeks: [[[-149, 135], [-119, 138], [-86, 147], [-52, 160], [-20, 169], [-1, 167], [17, 159]], [[-111, 249], [-98, 229], [-83, 200]]],
  trees: [
    [-37, 214, 1.3, "e"], [-35, 243, 1.1, "e"], [-11, 299, 1.1, "e"], [-105, 222, 0.9, "e"],
    [-89, 286, 1.0, "e"], [-61, 355, 1.0, "p"], [-23, 308, 1.0, "e"], [-47, 183, 1.0, "e"],
    [-53, 22, 2.4, "o", "nick"],
  ],
};

// Hole 4: 0.413 ft for each pixel of the trace. Basket B. Straight: the caddie book dogleg (39 ft right) is in the water on the sign.
const HOLE_4_SIGN = {
  path: [[-147, 24], [-130, 53], [-108, 81], [-90, 110], [-79, 141], [-71, 173], [-63, 205], [-51, 236], [-31, 260], [-10, 280], [5, 301], [20, 335]],
  shore: [[3, -22], [11, 18], [19, 59], [21, 93], [26, 130], [40, 161], [55, 195], [61, 236], [65, 278], [69, 320]],
  pathWidth: 14,
  ponds: [[[-61, 360], [-25, 349], [-33, 325], [-50, 309], [-67, 284], [-85, 281]]],
  creeks: [[[-54, 282], [-35, 274], [-14, 274], [2, 254], [14, 225], [29, 203], [50, 188]]],
  trees: [
    [-22, 249, 1.2, "e"], [-38, 210, 0.9, "o"], [-54, 185, 1.1, "e"], [-55, 155, 1.0, "e"],
    [-54, 129, 1.0, "e"], [-29, 126, 1.1, "o"], [-36, 89, 1.1, "e"], [-65, 94, 1.0, "e"],
    [-54, 47, 1.0, "e"], [-83, 64, 1.0, "e"], [-39, 12, 1.0, "o"], [-120, 111, 1.0, "e"],
    [-98, 199, 0.9, "p"], [-56, 307, 0.9, "e"], [-13, 306, 1.0, "e"], [-43, 108, 0.7, "b"],
    [24, 54, 1.8, "b", "nick"],
  ],
};

// Hole 5: 0.480 ft for each pixel of the trace. Basket B, across the path. Bends left (the caddie book dogleg).
const HOLE_5_SIGN = {
  path: [[34, -27], [20, 9], [0, 63], [-18, 118], [-24, 148], [-16, 179], [-2, 213], [6, 251], [3, 285], [-5, 318], [-16, 350], [-29, 376]],
  shore: [[75, -14], [53, 39], [40, 96], [28, 132], [31, 173], [46, 203], [45, 238], [28, 278], [21, 316], [20, 351], [13, 389]],
  fairway: [[0, 0], [-27, 177], [0, 354]],
  pathWidth: 14,
  ponds: [[[-187, 326], [-129, 344], [-130, 314], [-138, 291], [-123, 245], [-120, 196], [-110, 139], [-98, 102], [-112, 108], [-143, 189]]],
  trees: [
    [10, 127, 1.0, "e"], [18, 69, 0.9, "o"], [43, 6, 1.0, "e"], [11, 172, 1.0, "e"],
    [-40, 221, 1.2, "e"], [-67, 273, 1.1, "e"], [-29, 280, 1.0, "e"], [-88, 246, 1.1, "e"],
    [-112, 289, 1.0, "e"], [-49, 314, 1.0, "o"], [-104, 201, 1.0, "e"], [-80, 78, 1.1, "e"],
    [-72, 35, 1.0, "e"], [-38, 41, 1.0, "o"], [-65, -18, 1.0, "p"], [-95, 164, 0.9, "e"],
    [-43, 89, 0.7, "b"],
  ],
};

// Hole 6: 0.487 ft for each pixel of the trace. Basket D is not on the sign (it shows A, B and C). Claude put D on the line from the tee to A, at 299 ft: a guess.
const HOLE_6_SIGN = {
  path: [[24, -47], [29, -8], [32, 31], [29, 70], [23, 105], [9, 131], [-9, 148], [-23, 174], [-27, 208], [-26, 243], [-24, 277], [-22, 320], [-18, 369]],
  shore: [[49, -49], [65, 18], [66, 66], [62, 126], [40, 147], [29, 178], [35, 216], [39, 231], [36, 265], [39, 294], [34, 319], [34, 363]],
  pathWidth: 14,
  creekWidth: 10,
  creeks: [[[-133, -30], [-119, 27], [-99, 84], [-94, 132], [-104, 173], [-96, 206], [-69, 228], [-39, 232], [-10, 229], [19, 223], [38, 221]], [[-79, 341], [-80, 302], [-81, 253], [-68, 237]]],
  trees: [
    [18, 169, 0.9, "e"], [17, 204, 1.0, "e"], [28, 266, 1.1, "e"], [20, 326, 1.0, "e"],
    [-63, 100, 1.2, "e"], [-36, 72, 1.1, "o"], [-60, 31, 1.0, "e"], [-68, 144, 1.0, "e"],
    [-32, 116, 1.0, "e"], [-44, 186, 1.1, "e"], [-55, 216, 1.0, "e"], [-13, 197, 0.8, "o"],
    [-49, 274, 1.1, "e"], [-60, 310, 1.0, "p"], [-105, 256, 1.0, "e"], [-123, 135, 1.0, "e"],
    [-93, -5, 1.0, "e"], [-26, -12, 0.7, "b"],
  ],
};

// Hole 7: 0.551 ft for each pixel of the trace. Basket A (the sign says 310 ft). The boathouse is on the pier at the bottom right.
const HOLE_7_SIGN = {
  path: [[9, -27], [3, 17], [-8, 55], [-15, 82], [-10, 115], [3, 143], [12, 171], [13, 193], [4, 220], [-13, 248], [-27, 275], [-30, 297], [-20, 325], [-4, 353], [7, 380], [10, 413], [8, 435]],
  shore: [[34, -27], [42, 17], [57, 51], [62, 95], [48, 128], [44, 172], [41, 205], [48, 254], [52, 299], [41, 337], [37, 381], [44, 436]],
  pathWidth: 14,
  creekWidth: 8,
  rails: -107,
  creeks: [[[-54, 115], [-51, 82], [-20, 78], [7, 80], [29, 89], [56, 100]]],
  buildings: [[86, 10]],
  trees: [
    [-58, 335, 1.2, "e"], [-63, 291, 1.1, "e"], [-51, 247, 1.0, "e"], [-67, 202, 1.1, "e"],
    [-44, 175, 1.0, "o"], [-60, 142, 1.2, "e"], [-70, 92, 1.0, "e"], [-36, 49, 1.0, "e"],
    [-69, 15, 1.0, "e"], [-43, 401, 1.0, "e"], [-76, 379, 1.0, "p"], [-34, 214, 0.9, "e"],
    [-21, 126, 0.8, "o"], [45, 114, 1.6, "e", "nick"], [38, 323, 0.9, "e", "nick"], [44, 298, 0.9, "o", "nick"],
    [36, 276, 0.8, "e", "nick"],
  ],
  bridges: [[[83, 13], [46, 19]]],
};

// Hole 8: 0.552 ft for each pixel of the trace. Basket A (the sign says 312 ft). The throw crosses a bay of the lagoon.
const HOLE_8_SIGN = {
  path: [[-13, -28], [-21, 16], [-38, 57], [-67, 87], [-93, 119], [-102, 151], [-95, 189], [-82, 223], [-65, 258], [-51, 299], [-37, 333], [-30, 371], [-33, 411], [-40, 456]],
  shore: [[21, -16], [8, 26], [7, 61], [-3, 105], [-25, 132], [-31, 165], [-15, 200], [2, 236], [16, 276], [31, 317], [31, 364], [28, 422], [4, 472]],
  fairway: [[0, 0], [21, 102], [41, 209], [0, 294]],
  pathWidth: 14,
  rails: -99,
  trees: [
    [-46, 124, 1.2, "e"], [-87, 174, 1.0, "e"], [-56, 185, 1.0, "o"], [-38, 233, 1.0, "e"],
    [-41, 32, 1.0, "e"], [-124, 131, 1.0, "e"], [-107, 67, 1.0, "e"], [-153, 209, 1.0, "e"],
    [-120, 232, 0.9, "e"], [-67, 311, 1.1, "e"], [-14, 248, 0.7, "b"], [-102, 21, 1.0, "p"],
  ],
};

// Hole 9: 0.485 ft for each pixel of the trace. Basket B (the sign says 306 ft). The throw crosses the path.
const HOLE_9_SIGN = {
  path: [[29, -30], [43, 3], [52, 46], [56, 87], [50, 126], [34, 156], [9, 185], [-17, 218], [-39, 253], [-47, 276], [-49, 311], [-58, 338], [-80, 363]],
  shore: [[106, -10], [111, 51], [91, 106], [77, 163], [60, 208], [48, 245], [43, 294], [26, 340], [7, 385]],
  pathWidth: 14,
  trees: [
    [-32, 159, 1.3, "e"], [-94, 224, 1.0, "e"], [-77, 218, 1.0, "e"], [-54, 204, 1.1, "o"],
    [-84, 262, 1.0, "e"], [-102, 197, 1.0, "p"], [-100, 132, 1.0, "e"], [-87, 60, 1.0, "e"],
    [-40, 92, 0.9, "o"], [-35, 344, 1.1, "e"], [-73, 299, 1.0, "e"], [20, 261, 0.8, "e", "nick"],
  ],
};

// Hole 10: 0.520 ft for each pixel of the trace. Basket A (the sign says 255 ft). The throw crosses a bay of the lagoon.
const HOLE_10_SIGN = {
  path: [[-102, 399], [-76, 354], [-43, 306], [-2, 278], [32, 265], [50, 251], [67, 218], [84, 186], [112, 124], [123, 101]],
  pathWidth: 14,
  rails: 230,
  ponds: [[[-1010, 847], [-490, 1080], [-171, 368], [-152, 320], [-126, 274], [-108, 248], [-81, 226], [-54, 215], [-21, 219], [5, 225], [32, 202], [53, 161], [59, 117], [39, 86], [5, 59], [-41, 33], [-542, -197]]],
  waterSide: -1,
  trees: [
    [30, 219, 1.0, "e"], [38, 188, 1.0, "e"], [74, 159, 1.0, "o"], [66, 75, 1.1, "e"],
    [28, 58, 1.0, "e"], [22, 21, 0.9, "o"], [57, 311, 1.1, "e"], [89, 279, 1.0, "e"],
    [128, 217, 1.0, "e"], [78, 366, 1.1, "e"], [33, 391, 1.0, "p"], [144, 156, 1.0, "e"],
    [122, 180, 1.0, "e"],
  ],
};

// Hole 11: 0.561 ft for each pixel of the trace. Basket B (the sign says 375 ft). No trees in the large dark group on the left of the fairway: it is on the water side (D12).
const HOLE_11_SIGN = {
  path: [[84, 2], [48, 37], [21, 75], [-2, 115], [-30, 147], [-64, 177], [-93, 208], [-113, 255], [-119, 294], [-118, 336], [-108, 375], [-92, 416], [-80, 444]],
  shore: [[-22, -34], [-45, 17], [-71, 68], [-97, 118], [-121, 169], [-141, 222], [-167, 272], [-189, 318], [-194, 369], [-189, 407]],
  pathWidth: 14,
  rails: 188,
  waterSide: -1,
  trees: [
    [26, 172, 1.1, "e"], [53, 145, 1.0, "e"], [49, 191, 1.0, "o"], [13, 386, 1.0, "e"],
    [56, 312, 1.1, "e"], [94, 236, 1.0, "e"], [105, 151, 1.0, "e"], [154, 109, 1.0, "p"],
    [123, 62, 1.0, "e"], [20, 16, 1.0, "e"],
  ],
};

// Hole 12: 0.578 ft for each pixel of the trace. Basket A (the sign says 336 ft). Straight: the caddie book dogleg is only 4 ft.
const HOLE_12_SIGN = {
  path: [[-92, -41], [-90, 7], [-71, 63], [-49, 109], [-28, 154], [-7, 199], [7, 248], [5, 277], [-15, 303], [-37, 328], [-55, 360], [-68, 399], [-71, 434], [-70, 458]],
  shore: [[-127, -47], [-146, 8], [-162, 64], [-156, 112], [-130, 164], [-104, 210], [-75, 245], [-65, 258], [-88, 284], [-97, 335], [-99, 376], [-101, 417], [-110, 450]],
  pathWidth: 14,
  rails: 105,
  waterSide: -1,
  trees: [
    [41, 66, 1.1, "e"], [35, 159, 1.0, "e"], [34, 230, 1.0, "e"], [27, 299, 1.0, "o"],
    [66, 118, 1.0, "e"], [27, 111, 1.0, "e"], [17, 415, 1.0, "p"], [-15, 432, 1.1, "e"],
    [-46, 74, 1.2, "e"], [-59, 289, 1.2, "e"], [-82, 349, 1.0, "e"], [-91, 207, 1.1, "e"],
    [-109, 145, 1.0, "o"], [-116, 85, 1.0, "e"], [-16, 215, 0.8, "o"], [-34, 376, 1.0, "e"],
    [-44, 427, 1.0, "e"], [-119, 37, 1.0, "e"], [-25, 42, 0.7, "b"],
  ],
};

// Hole 13: 0.507 ft for each pixel of the trace. Basket B (the sign says 315 ft). A creek crosses the fairway before basket A.
const HOLE_13_SIGN = {
  path: [[-52, -17], [-44, 23], [-29, 63], [-16, 98], [-22, 128], [-35, 165], [-45, 196], [-46, 227], [-36, 256], [-31, 281], [-30, 317], [-35, 358], [-40, 389], [-41, 409]],
  shore: [[-72, -16], [-74, 35], [-81, 87], [-82, 138], [-81, 188], [-83, 234], [-89, 270], [-91, 311], [-93, 362], [-94, 413]],
  pathWidth: 14,
  creekWidth: 8,
  rails: 40,
  creeks: [[[-94, 265], [-68, 274], [-37, 276], [-12, 271], [9, 281], [15, 304], [14, 322]], [[9, 281], [15, 258], [16, 243]]],
  waterSide: -1,
  trees: [
    [25, 151, 1.0, "e"], [27, 212, 1.1, "e"], [19, 50, 1.0, "e"], [22, 253, 0.9, "o"],
    [38, 343, 1.0, "e"], [21, 85, 1.0, "e"], [37, 175, 1.0, "p"], [-78, 56, 1.0, "e"],
    [-53, 125, 1.1, "e"],
  ],
};

// Hole 14: 0.517 ft for each pixel of the trace. Basket A (the sign says 243 ft). A creek crosses the fairway. The boathouse is on the pier at the bottom left.
const HOLE_14_SIGN = {
  path: [[-66, -49], [-65, -7], [-64, 35], [-63, 77], [-62, 119], [-58, 161], [-52, 202], [-53, 234], [-69, 258], [-86, 278], [-98, 296], [-102, 350], [-101, 403]],
  shore: [[-129, -36], [-126, 16], [-125, 69], [-117, 131], [-109, 171], [-105, 213], [-107, 256], [-122, 280], [-133, 304], [-133, 357], [-127, 408]],
  pathWidth: 14,
  creekWidth: 10,
  rails: 23,
  creeks: [[[15, 378], [25, 328], [31, 279], [17, 250], [23, 217], [24, 196], [0, 175], [-32, 160], [-58, 160], [-109, 171]], [[-32, 159], [7, 141], [14, 113], [13, 71], [10, 35]]],
  waterSide: -1,
  buildings: [[-157, 31]],
  trees: [
    [43, 239, 1.0, "e"], [54, 290, 1.0, "e"], [42, 330, 1.0, "e"], [-38, 82, 1.1, "e"],
    [-100, 64, 1.0, "e"], [56, 348, 1.0, "o"], [-26, 223, 1.6, "e", "nick"], [22, 252, 2.0, "b", "nick"],
  ],
  reeds: [{"outline": [[0, 149], [15, 145], [23, 114], [23, 69], [20, 30], [0, 34], [3, 71], [5, 113], [3, 136]], "height": 1.2}, {"outline": [[5, 380], [25, 376], [36, 328], [41, 277], [21, 280], [16, 327]], "height": 1.2}],
};

// Hole 15: 0.678 ft for each pixel of the trace. Basket A (the sign says 324 ft). Straight: the caddie book dogleg is 13 ft. A slough runs on the right, along the railroad.
const HOLE_15_SIGN = {
  path: [[-2, -136], [-52, -98], [-96, -47], [-110, 21], [-110, 75], [-92, 110], [-66, 139], [-48, 174], [-47, 215], [-56, 255], [-70, 308], [-80, 362], [-87, 430]],
  shore: [[-124, -143], [-133, -49], [-134, 19], [-138, 87], [-134, 141], [-116, 176], [-98, 212], [-108, 265], [-118, 326], [-128, 373], [-138, 427]],
  pathWidth: 14,
  rails: 105,
  ponds: [[[48, 282], [61, 235], [72, 154], [80, 86], [88, 5], [103, -75], [103, -130], [79, -131], [63, -37], [44, 57], [43, 139], [49, 207], [45, 275]]],
  waterSide: -1,
  trees: [
    [27, 56, 1.0, "e"], [29, 131, 1.0, "e"], [25, 212, 1.1, "e"], [26, 301, 1.0, "o"],
    [28, 382, 1.0, "e"], [34, -52, 1.0, "e"], [29, -93, 1.0, "e"], [-46, 38, 1.0, "e"],
    [-37, 113, 1.1, "e"],
  ],
};

// Hole 16: 0.667 ft for each pixel of the trace. Basket B (the sign says 360 ft). A creek crosses the path, and a slough is on the right of the tee.
const HOLE_16_SIGN = {
  path: [[40, -102], [18, -51], [-3, -1], [-28, 50], [-38, 89], [-41, 129], [-29, 164], [-18, 200], [-22, 253], [-34, 319], [-34, 373], [-43, 419], [-55, 450]],
  shore: [[-26, -112], [-45, -34], [-68, 43], [-86, 94], [-119, 130], [-133, 181], [-135, 235], [-157, 286], [-187, 348], [-209, 426]],
  pathWidth: 14,
  creekWidth: 8,
  rails: 132,
  ponds: [[[-2, 162], [37, 151], [61, 145], [59, 117], [67, 65], [95, 15], [124, -34], [145, -85], [86, -94], [61, -44], [37, -1], [17, 43], [2, 95], [-9, 140]]],
  creeks: [[[-130, 202], [-87, 185], [-58, 173], [-32, 157], [-3, 167], [33, 152]], [[24, 463], [47, 399], [65, 301], [71, 214], [60, 155]]],
  waterSide: -1,
  trees: [
    [18, 205, 1.1, "e"], [23, 260, 1.0, "e"], [25, 328, 1.0, "o"], [32, 370, 1.0, "e"],
    [-12, 437, 1.0, "e"], [-43, 34, 1.1, "e"], [-73, 96, 1.1, "e"], [-66, 226, 1.0, "e"],
    [-91, 296, 1.1, "e"], [-66, 354, 1.0, "e"], [-128, 358, 1.0, "e"], [-95, 404, 1.0, "e"],
    [-83, 162, 1.0, "o"], [-80, -26, 1.0, "e"],
  ],
  reeds: [{"outline": [[-2, 162], [37, 151], [61, 145], [59, 117], [67, 65], [95, 15], [124, -34], [145, -85], [86, -94], [61, -44], [37, -1], [17, 43], [2, 95], [-9, 140]], "height": 1.6}],
};

// Hole 17: 0.680 ft for each pixel of the trace. Basket A (the sign says 273 ft). The sign shows the lagoon on the left; the caddie book notes name none.
const HOLE_17_SIGN = {
  path: [[4, -27], [2, 28], [4, 82], [3, 137], [-12, 190], [-29, 236], [-36, 270], [-30, 318], [-30, 366], [-42, 419], [-43, 474], [-56, 507], [-92, 521], [-133, 521], [-174, 531]],
  shore: [[-118, -38], [-134, 29], [-147, 96], [-149, 164], [-134, 220], [-131, 262], [-139, 315], [-158, 341], [-181, 366], [-193, 427], [-205, 528]],
  pathWidth: 14,
  creekWidth: 8,
  rails: 96,
  ponds: [[[-9, 545], [25, 548], [35, 481], [43, 379], [45, 325], [53, 264], [43, 263], [27, 330], [10, 376], [-5, 464]]],
  creeks: [[[-128, 231], [-94, 237], [-56, 268], [-25, 298], [8, 321], [34, 330], [62, 319]], [[-26, 240], [2, 225], [32, 194], [56, 162], [79, 130], [94, 76]]],
  waterSide: -1,
  trees: [
    [28, 241, 1.0, "e"], [37, 140, 1.1, "e"], [51, 209, 1.0, "e"], [29, 71, 1.0, "e"],
    [53, 32, 1.0, "o"], [24, 289, 1.0, "e"], [60, 265, 1.0, "p"], [-64, 199, 1.2, "e"],
    [-85, 129, 1.0, "e"], [-52, 64, 1.1, "e"], [-106, 59, 1.0, "o"], [-44, 133, 1.0, "e"],
    [-116, 331, 1.1, "e"], [-76, 335, 1.0, "e"], [-52, 221, 0.9, "o"], [-137, 179, 1.0, "e"],
    [-20, 12, 0.7, "b"],
  ],
};

// Hole 18: 0.383 ft for each pixel of the trace. Basket A. The sign says 237 ft; the caddie book says 195 ft. The throw crosses the edge of the lagoon. The first tree is the large tree of hole 18 (Nick). Nick asked for it a bit closer to the shore (2026-12-22). Claude kept it to the right of the sign, so that it does not hide the basket.
const HOLE_18_SIGN = {
  path: [[8, 304], [20, 295], [43, 292], [81, 296]],
  shore: [[-8, -20], [-5, 11], [9, 35], [16, 58], [16, 89], [9, 123], [-7, 142], [-24, 156], [-31, 187], [-38, 225], [-44, 263], [-46, 301]],
  pathWidth: 14,
  creekWidth: 8,
  creeks: [[[12, 47], [35, 50], [58, 60], [76, 77], [91, 89]]],
  waterSide: -1,
  trees: [
    [46, 115, 2.6, "o"], [48, 190, 1.0, "e"], [35, 228, 1.1, "e"], [14, 246, 1.0, "e"],
    [70, 134, 1.0, "e"], [64, 91, 1.0, "o"], [82, 46, 1.0, "e"], [45, 259, 1.0, "e"],
    [19, 158, 0.9, "o"],
  ],
};

export const AQUATIC_PARK = {
  name: "Aquatic Park",
  holes: [
    { par: 3, feet: 305, pin: "B", dogleg: { at: 0.52, right: 43 }, water: "right", creek: false, sign: HOLE_1_SIGN, },
    { par: 3, feet: 279, pin: "A", dogleg: null, water: null, creek: true, sign: HOLE_2_SIGN, },
    { par: 3, feet: 261, pin: "A", dogleg: { at: 0.49, right: 31 }, water: "right", creek: true, sign: HOLE_3_SIGN, },
    { par: 3, feet: 270, pin: "B", dogleg: { at: 0.26, right: 39 }, water: "right", creek: true, sign: HOLE_4_SIGN, },
    { par: 3, feet: 354, pin: "B", dogleg: { at: 0.5, right: -27, shoreTrees: "half" }, water: "right", creek: false, shoreTrees: "half", sign: HOLE_5_SIGN, },
    { par: 3, feet: 299, pin: "D", dogleg: null, water: "right", creek: true, shoreTrees: "all", sign: HOLE_6_SIGN, },
    { par: 3, feet: 303, pin: "A", dogleg: null, water: "right", creek: true, sign: HOLE_7_SIGN, },
    { par: 3, feet: 294, pin: "A", dogleg: null, water: "carry", creek: false, sign: HOLE_8_SIGN, },
    { par: 3, feet: 283, pin: "B", dogleg: null, water: "right", creek: false, sign: HOLE_9_SIGN, },
    { par: 3, feet: 248, pin: "A", dogleg: null, water: "carry", creek: false, sign: HOLE_10_SIGN, },
    { par: 3, feet: 395, pin: "B", dogleg: null, water: "left", creek: false, sign: HOLE_11_SIGN, },
    { par: 3, feet: 350, pin: "A", dogleg: { at: 0.82, right: 4, shoreTrees: "all" }, water: "left", creek: false, shoreTrees: "all", sign: HOLE_12_SIGN, },
    { par: 3, feet: 320, pin: "B", dogleg: null, water: "left", creek: true, shoreTrees: "few", sign: HOLE_13_SIGN, },
    { par: 3, feet: 254, pin: "A", dogleg: null, water: "left", creek: true, shoreTrees: "few", sign: HOLE_14_SIGN, },
    { par: 3, feet: 348, pin: "A", dogleg: { at: 0.3, right: -13, shoreTrees: "few" }, water: "left", creek: false, shoreTrees: "few", sign: HOLE_15_SIGN, },
    { par: 3, feet: 395, pin: "B", dogleg: null, water: "left", creek: true, shoreTrees: "all", sign: HOLE_16_SIGN, },
    { par: 3, feet: 290, pin: "A", dogleg: null, water: null, creek: true, shoreTrees: "all", sign: HOLE_17_SIGN, },
    { par: 3, feet: 195, pin: "A", dogleg: null, water: "carry", creek: false, guard: "right", sign: HOLE_18_SIGN, },
  ],
};
