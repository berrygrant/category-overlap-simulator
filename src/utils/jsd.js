import { normalizeDiscreteMass } from './stats.js';

const EPSILON = Number.EPSILON;

// Mirrors the phonJSD R package core: KL and JSD are computed on
// normalized discrete probability masses and reported in bits.
export function klDivergence(probabilityP, probabilityQ) {
  return probabilityP.reduce((total, value, index) => {
    const p = value === 0 ? EPSILON : value;
    const q = probabilityQ[index] === 0 ? EPSILON : probabilityQ[index];
    return total + p * Math.log2(p / q);
  }, 0);
}

export function jensenShannonDivergence(probabilityP, probabilityQ) {
  const p = normalizeDiscreteMass(probabilityP);
  const q = normalizeDiscreteMass(probabilityQ);
  const mixture = p.map((value, index) => 0.5 * (value + q[index]));

  return 0.5 * klDivergence(p, mixture) + 0.5 * klDivergence(q, mixture);
}

export function jensenShannonDistance(probabilityP, probabilityQ) {
  return Math.sqrt(jensenShannonDivergence(probabilityP, probabilityQ));
}
