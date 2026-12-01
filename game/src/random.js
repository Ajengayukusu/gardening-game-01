// A small seeded random number generator: the same seed gives the same garden,
// which is what makes the screenshot scenes repeatable. A plain linear
// congruential generator, kept in 32 bits, with a warm-up so the first values
// are not visibly correlated with the seed.

export function createRandom(seed) {
  let state = (seed >>> 0) || 0x9e3779b9;
  for (let warm = 0; warm < 8; warm += 1) {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
  }
  return function random() {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    return state / 4294967296;
  };
}
