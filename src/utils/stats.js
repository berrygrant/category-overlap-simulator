const A = [
  -3.969683028665376e1,
  2.209460984245205e2,
  -2.759285104469687e2,
  1.38357751867269e2,
  -3.066479806614716e1,
  2.506628277459239,
];

const B = [
  -5.447609879822406e1,
  1.615858368580409e2,
  -1.556989798598866e2,
  6.680131188771972e1,
  -1.328068155288572e1,
];

const C = [
  -7.784894002430293e-3,
  -3.223964580411365e-1,
  -2.400758277161838,
  -2.549732539343734,
  4.374664141464968,
  2.938163982698783,
];

const D = [
  7.784695709041462e-3,
  3.224671290700398e-1,
  2.445134137142996,
  3.754408661907416,
];

function inverseNormalCdf(probability) {
  const p = Math.min(Math.max(probability, 1e-12), 1 - 1e-12);
  const plow = 0.02425;
  const phigh = 1 - plow;

  if (p < plow) {
    const q = Math.sqrt(-2 * Math.log(p));
    return (
      (((((C[0] * q + C[1]) * q + C[2]) * q + C[3]) * q + C[4]) * q + C[5]) /
      ((((D[0] * q + D[1]) * q + D[2]) * q + D[3]) * q + 1)
    );
  }

  if (p > phigh) {
    const q = Math.sqrt(-2 * Math.log(1 - p));
    return -(
      (((((C[0] * q + C[1]) * q + C[2]) * q + C[3]) * q + C[4]) * q + C[5]) /
      ((((D[0] * q + D[1]) * q + D[2]) * q + D[3]) * q + 1)
    );
  }

  const q = p - 0.5;
  const r = q * q;

  return (
    (((((A[0] * r + A[1]) * r + A[2]) * r + A[3]) * r + A[4]) * r + A[5]) * q /
    (((((B[0] * r + B[1]) * r + B[2]) * r + B[3]) * r + B[4]) * r + 1)
  );
}

function vanDerCorput(index, base) {
  let result = 0;
  let denominator = 1;
  let value = index;

  while (value > 0) {
    denominator *= base;
    result += (value % base) / denominator;
    value = Math.floor(value / base);
  }

  return result;
}

export function meanOf(values) {
  if (!values.length) {
    return 0;
  }

  return values.reduce((sum, value) => sum + value, 0) / values.length;
}

export function sampleVariance(values) {
  if (values.length < 2) {
    return 0;
  }

  const mean = meanOf(values);
  const squaredDeviationSum = values.reduce(
    (sum, value) => sum + (value - mean) ** 2,
    0,
  );

  return squaredDeviationSum / (values.length - 1);
}

export function createEvaluationGrid(parameters, pointCount = 320) {
  const varianceA = Math.max(parameters.varianceA, 1e-6);
  const varianceB = Math.max(parameters.varianceB, 1e-6);
  const sdA = Math.sqrt(varianceA);
  const sdB = Math.sqrt(varianceB);

  const minimum = Math.min(parameters.meanA - 4.5 * sdA, parameters.meanB - 4.5 * sdB);
  const maximum = Math.max(parameters.meanA + 4.5 * sdA, parameters.meanB + 4.5 * sdB);
  const span = Math.max(maximum - minimum, 1);
  const paddedMinimum = minimum - span * 0.08;
  const paddedMaximum = maximum + span * 0.08;
  const step = (paddedMaximum - paddedMinimum) / (pointCount - 1);

  return Array.from({ length: pointCount }, (_, index) => paddedMinimum + step * index);
}

export function generateGaussianSample(mean, variance, sampleSize) {
  const safeVariance = Math.max(variance, 1e-6);
  const sd = Math.sqrt(safeVariance);

  return Array.from({ length: sampleSize }, (_, index) => {
    const probability = (index + 0.5) / sampleSize;
    return mean + sd * inverseNormalCdf(probability);
  });
}

export function createSeededRng(seed) {
  let state = seed >>> 0;

  return function nextRandom() {
    state = (state + 0x6d2b79f5) | 0;
    let value = Math.imul(state ^ (state >>> 15), 1 | state);
    value ^= value + Math.imul(value ^ (value >>> 7), 61 | value);
    return ((value ^ (value >>> 14)) >>> 0) / 4294967296;
  };
}

function nextGaussianPair(rng) {
  const u1 = Math.max(rng(), 1e-12);
  const u2 = rng();
  const magnitude = Math.sqrt(-2 * Math.log(u1));
  const angle = 2 * Math.PI * u2;

  return {
    z1: magnitude * Math.cos(angle),
    z2: magnitude * Math.sin(angle),
  };
}

export function generateGaussianSampleRandom(mean, variance, sampleSize, rng) {
  const safeVariance = Math.max(variance, 1e-6);
  const sd = Math.sqrt(safeVariance);
  const samples = [];

  while (samples.length < sampleSize) {
    const { z1 } = nextGaussianPair(rng);
    samples.push(mean + sd * z1);

    if (samples.length < sampleSize) {
      samples.push(mean - sd * z1);
    }
  }

  return samples;
}

export function generateBivariateGaussianSample(
  meanX,
  meanY,
  varianceX,
  varianceY,
  correlation,
  sampleSize,
) {
  const safeVarianceX = Math.max(varianceX, 1e-6);
  const safeVarianceY = Math.max(varianceY, 1e-6);
  const safeCorrelation = Math.max(Math.min(correlation, 0.95), -0.95);
  const sdX = Math.sqrt(safeVarianceX);
  const sdY = Math.sqrt(safeVarianceY);
  const sharedScale = Math.sqrt(1 - safeCorrelation ** 2);
  const latentPairs = [];
  const pairCount = Math.ceil(sampleSize / 2);

  for (let index = 0; index < pairCount; index += 1) {
    const u1 = Math.min(Math.max(vanDerCorput(index + 1, 2), 1e-12), 1 - 1e-12);
    const u2 = Math.min(Math.max(vanDerCorput(index + 1, 3), 1e-12), 1 - 1e-12);
    const z1 = inverseNormalCdf(u1);
    const z2 = inverseNormalCdf(u2);

    latentPairs.push({ z1, z2 });

    if (latentPairs.length < sampleSize) {
      latentPairs.push({ z1: -z1, z2: -z2 });
    }
  }

  const z1Values = latentPairs.map((pair) => pair.z1);
  const z2Values = latentPairs.map((pair) => pair.z2);
  const meanZ1 = meanOf(z1Values);
  const meanZ2 = meanOf(z2Values);
  const sdZ1 = Math.sqrt(Math.max(sampleVariance(z1Values), 1e-6));
  const sdZ2 = Math.sqrt(Math.max(sampleVariance(z2Values), 1e-6));

  return latentPairs.map(({ z1, z2 }) => {
    const normalizedZ1 = (z1 - meanZ1) / sdZ1;
    const normalizedZ2 = (z2 - meanZ2) / sdZ2;

    return {
      x: meanX + sdX * normalizedZ1,
      y: meanY + sdY * (safeCorrelation * normalizedZ1 + sharedScale * normalizedZ2),
    };
  });
}

export function generateBivariateGaussianSampleRandom(
  meanX,
  meanY,
  varianceX,
  varianceY,
  correlation,
  sampleSize,
  rng,
) {
  const safeVarianceX = Math.max(varianceX, 1e-6);
  const safeVarianceY = Math.max(varianceY, 1e-6);
  const safeCorrelation = Math.max(Math.min(correlation, 0.95), -0.95);
  const sdX = Math.sqrt(safeVarianceX);
  const sdY = Math.sqrt(safeVarianceY);
  const sharedScale = Math.sqrt(1 - safeCorrelation ** 2);
  const samples = [];

  while (samples.length < sampleSize) {
    const { z1, z2 } = nextGaussianPair(rng);
    samples.push({
      x: meanX + sdX * z1,
      y: meanY + sdY * (safeCorrelation * z1 + sharedScale * z2),
    });

    if (samples.length < sampleSize) {
      samples.push({
        x: meanX - sdX * z1,
        y: meanY - sdY * (safeCorrelation * z1 + sharedScale * z2),
      });
    }
  }

  return samples;
}

export function meanPoint2D(points) {
  if (!points.length) {
    return { x: 0, y: 0 };
  }

  const sums = points.reduce(
    (accumulator, point) => ({
      x: accumulator.x + point.x,
      y: accumulator.y + point.y,
    }),
    { x: 0, y: 0 },
  );

  return {
    x: sums.x / points.length,
    y: sums.y / points.length,
  };
}

function scatterMatrix2D(points, meanPoint) {
  return points.reduce(
    (matrix, point) => {
      const dx = point.x - meanPoint.x;
      const dy = point.y - meanPoint.y;

      return [
        [matrix[0][0] + dx * dx, matrix[0][1] + dx * dy],
        [matrix[1][0] + dx * dy, matrix[1][1] + dy * dy],
      ];
    },
    [
      [0, 0],
      [0, 0],
    ],
  );
}

function outerProduct2D(vector) {
  return [
    [vector[0] * vector[0], vector[0] * vector[1]],
    [vector[1] * vector[0], vector[1] * vector[1]],
  ];
}

export function covarianceMatrix2D(points) {
  if (points.length < 2) {
    return [
      [1e-6, 0],
      [0, 1e-6],
    ];
  }

  const meanPoint = meanPoint2D(points);
  const scatter = scatterMatrix2D(points, meanPoint);

  return scaleMatrix2D(scatter, 1 / (points.length - 1));
}

export function addMatrix2D(left, right) {
  return [
    [left[0][0] + right[0][0], left[0][1] + right[0][1]],
    [left[1][0] + right[1][0], left[1][1] + right[1][1]],
  ];
}

export function scaleMatrix2D(matrix, scalar) {
  return [
    [matrix[0][0] * scalar, matrix[0][1] * scalar],
    [matrix[1][0] * scalar, matrix[1][1] * scalar],
  ];
}

export function determinant2D(matrix) {
  return matrix[0][0] * matrix[1][1] - matrix[0][1] * matrix[1][0];
}

export function inverseMatrix2D(matrix, eps = 1e-6) {
  const regularized = [
    [matrix[0][0] + eps, matrix[0][1]],
    [matrix[1][0], matrix[1][1] + eps],
  ];
  const determinant = determinant2D(regularized);

  if (!Number.isFinite(determinant) || Math.abs(determinant) < eps) {
    return [
      [1 / eps, 0],
      [0, 1 / eps],
    ];
  }

  return [
    [regularized[1][1] / determinant, -regularized[0][1] / determinant],
    [-regularized[1][0] / determinant, regularized[0][0] / determinant],
  ];
}

export function multiplyMatrices2D(left, right) {
  return [
    [
      left[0][0] * right[0][0] + left[0][1] * right[1][0],
      left[0][0] * right[0][1] + left[0][1] * right[1][1],
    ],
    [
      left[1][0] * right[0][0] + left[1][1] * right[1][0],
      left[1][0] * right[0][1] + left[1][1] * right[1][1],
    ],
  ];
}

export function traceMatrix2D(matrix) {
  return matrix[0][0] + matrix[1][1];
}

export function quadraticForm2D(vector, matrix) {
  return (
    vector[0] * (matrix[0][0] * vector[0] + matrix[0][1] * vector[1]) +
    vector[1] * (matrix[1][0] * vector[0] + matrix[1][1] * vector[1])
  );
}

function ellipseDecomposition(covariance) {
  const a = covariance[0][0];
  const b = covariance[0][1];
  const d = covariance[1][1];
  const trace = a + d;
  const discriminant = Math.sqrt(Math.max((a - d) ** 2 + 4 * b * b, 0));

  return {
    lambda1: Math.max((trace + discriminant) / 2, 1e-6),
    lambda2: Math.max((trace - discriminant) / 2, 1e-6),
    angle: 0.5 * Math.atan2(2 * b, a - d),
  };
}

export function covarianceEllipsePoints(
  meanPoint,
  covariance,
  radiusScale = Math.sqrt(5.991),
  pointCount = 72,
) {
  const { lambda1, lambda2, angle } = ellipseDecomposition(covariance);
  const radius1 = Math.sqrt(lambda1) * radiusScale;
  const radius2 = Math.sqrt(lambda2) * radiusScale;
  const cosAngle = Math.cos(angle);
  const sinAngle = Math.sin(angle);

  return Array.from({ length: pointCount }, (_, index) => {
    const theta = (index / pointCount) * 2 * Math.PI;
    const ellipseX = radius1 * Math.cos(theta);
    const ellipseY = radius2 * Math.sin(theta);

    return {
      x: meanPoint.x + ellipseX * cosAngle - ellipseY * sinAngle,
      y: meanPoint.y + ellipseX * sinAngle + ellipseY * cosAngle,
    };
  });
}

export function ellipseAxisVectors(covariance, radiusScale = Math.sqrt(5.991)) {
  const { lambda1, lambda2, angle } = ellipseDecomposition(covariance);
  const majorRadius = Math.sqrt(lambda1) * radiusScale;
  const minorRadius = Math.sqrt(lambda2) * radiusScale;

  return {
    major: {
      x: majorRadius * Math.cos(angle),
      y: majorRadius * Math.sin(angle),
    },
    minor: {
      x: -minorRadius * Math.sin(angle),
      y: minorRadius * Math.cos(angle),
    },
  };
}

export function covarianceFromEllipseAxes(
  majorAxisVector,
  minorAxisVector,
  radiusScale = Math.sqrt(5.991),
) {
  const scale = radiusScale * radiusScale;

  return [
    [
      (majorAxisVector.x * majorAxisVector.x + minorAxisVector.x * minorAxisVector.x) / scale,
      (majorAxisVector.x * majorAxisVector.y + minorAxisVector.x * minorAxisVector.y) / scale,
    ],
    [
      (majorAxisVector.x * majorAxisVector.y + minorAxisVector.x * minorAxisVector.y) / scale,
      (majorAxisVector.y * majorAxisVector.y + minorAxisVector.y * minorAxisVector.y) / scale,
    ],
  ];
}

export function integrateOnGrid(grid, values) {
  if (grid.length < 2 || values.length !== grid.length) {
    return 0;
  }

  let total = 0;

  for (let index = 0; index < grid.length - 1; index += 1) {
    const width = grid[index + 1] - grid[index];
    total += 0.5 * (values[index] + values[index + 1]) * width;
  }

  return total;
}

export function normalizeDensity(grid, density) {
  const area = integrateOnGrid(grid, density);

  if (!Number.isFinite(area) || area <= 0) {
    return density.map(() => 0);
  }

  return density.map((value) => value / area);
}

export function computeOverlapCoefficient(grid, densityA, densityB) {
  const sharedDensity = densityA.map((value, index) => Math.min(value, densityB[index]));
  return integrateOnGrid(grid, sharedDensity);
}

export function normalizeDiscreteMass(values) {
  const total = values.reduce((sum, value) => sum + value, 0);

  if (!Number.isFinite(total) || total <= 0) {
    return values.map(() => 0);
  }

  return values.map((value) => value / total);
}

export function computeDiscreteOverlapCoefficient(probabilityA, probabilityB) {
  return probabilityA.reduce(
    (total, value, index) => total + Math.min(value, probabilityB[index]),
    0,
  );
}

export function computeBayesErrorDiscrete(probabilityA, probabilityB, priorA, priorB) {
  return probabilityA.reduce(
    (total, value, index) => total + Math.min(priorA * value, priorB * probabilityB[index]),
    0,
  );
}

export function computeCohensD(meanA, meanB, varianceA, varianceB) {
  const pooledSd = Math.sqrt(Math.max((varianceA + varianceB) / 2, 1e-6));
  return (meanB - meanA) / pooledSd;
}

export function computeMeanDifferenceFromSamples(samplesA, samplesB) {
  return meanOf(samplesB) - meanOf(samplesA);
}

export function computeEuclideanDistance1D(samplesA, samplesB) {
  return Math.abs(computeMeanDifferenceFromSamples(samplesA, samplesB));
}

export function computeCohensDFromSamples(samplesA, samplesB) {
  const varianceA = sampleVariance(samplesA);
  const varianceB = sampleVariance(samplesB);
  const degreesOfFreedom = samplesA.length + samplesB.length - 2;

  if (degreesOfFreedom <= 0) {
    return 0;
  }

  const pooledVariance =
    ((samplesA.length - 1) * varianceA + (samplesB.length - 1) * varianceB) /
    degreesOfFreedom;
  const pooledSd = Math.sqrt(Math.max(pooledVariance, 1e-6));

  return computeMeanDifferenceFromSamples(samplesA, samplesB) / pooledSd;
}

export function computeMahalanobisDistance1D(samplesA, samplesB, eps = 1e-6) {
  const combinedVariance = sampleVariance([...samplesA, ...samplesB]);
  return computeEuclideanDistance1D(samplesA, samplesB) / Math.sqrt(Math.max(combinedVariance, eps));
}

export function computePillaiTrace1D(samplesA, samplesB) {
  if (!samplesA.length || !samplesB.length) {
    return 0;
  }

  const meanA = meanOf(samplesA);
  const meanB = meanOf(samplesB);
  const grandMean =
    (samplesA.length * meanA + samplesB.length * meanB) / (samplesA.length + samplesB.length);

  const ssBetween =
    samplesA.length * (meanA - grandMean) ** 2 + samplesB.length * (meanB - grandMean) ** 2;
  const ssWithin =
    samplesA.reduce((sum, value) => sum + (value - meanA) ** 2, 0) +
    samplesB.reduce((sum, value) => sum + (value - meanB) ** 2, 0);
  const total = ssBetween + ssWithin;

  if (!Number.isFinite(total) || total <= 0) {
    return 0;
  }

  return ssBetween / total;
}

export function computeBhattacharyyaDistance1D(samplesA, samplesB, eps = 1e-6) {
  const varianceA = Math.max(sampleVariance(samplesA), eps);
  const varianceB = Math.max(sampleVariance(samplesB), eps);
  const meanDifference = computeMeanDifferenceFromSamples(samplesA, samplesB);
  const averageVariance = (varianceA + varianceB) / 2;
  const term1 = 0.125 * (meanDifference ** 2 / averageVariance);
  const term2 = 0.5 * Math.log(averageVariance / Math.sqrt(varianceA * varianceB));

  return term1 + term2;
}

export function computeBhattacharyyaAffinity1D(samplesA, samplesB, eps = 1e-6) {
  return Math.exp(-computeBhattacharyyaDistance1D(samplesA, samplesB, eps));
}

export function computeEuclideanDistance2D(samplesA, samplesB) {
  const meanA = meanPoint2D(samplesA);
  const meanB = meanPoint2D(samplesB);

  return Math.hypot(meanB.x - meanA.x, meanB.y - meanA.y);
}

export function computeMahalanobisDistance2D(samplesA, samplesB, eps = 1e-6) {
  const meanA = meanPoint2D(samplesA);
  const meanB = meanPoint2D(samplesB);
  const combinedCovariance = covarianceMatrix2D([...samplesA, ...samplesB]);
  const inverseCovariance = inverseMatrix2D(combinedCovariance, eps);
  const difference = [meanB.x - meanA.x, meanB.y - meanA.y];

  return Math.sqrt(Math.max(quadraticForm2D(difference, inverseCovariance), 0));
}

export function computePillaiTrace2D(samplesA, samplesB, eps = 1e-6) {
  if (!samplesA.length || !samplesB.length) {
    return 0;
  }

  const meanA = meanPoint2D(samplesA);
  const meanB = meanPoint2D(samplesB);
  const grandMean = meanPoint2D([...samplesA, ...samplesB]);
  const deltaA = [meanA.x - grandMean.x, meanA.y - grandMean.y];
  const deltaB = [meanB.x - grandMean.x, meanB.y - grandMean.y];
  const hypothesis = addMatrix2D(
    scaleMatrix2D(outerProduct2D(deltaA), samplesA.length),
    scaleMatrix2D(outerProduct2D(deltaB), samplesB.length),
  );
  const error = addMatrix2D(
    scatterMatrix2D(samplesA, meanA),
    scatterMatrix2D(samplesB, meanB),
  );
  const total = addMatrix2D(hypothesis, error);
  const pillai = traceMatrix2D(
    multiplyMatrices2D(hypothesis, inverseMatrix2D(total, eps)),
  );

  return Math.max(0, Math.min(1, pillai));
}

export function computeBhattacharyyaDistance2D(samplesA, samplesB, eps = 1e-6) {
  const meanA = meanPoint2D(samplesA);
  const meanB = meanPoint2D(samplesB);
  const covarianceA = covarianceMatrix2D(samplesA);
  const covarianceB = covarianceMatrix2D(samplesB);
  const regularizedA = addMatrix2D(covarianceA, [
    [eps, 0],
    [0, eps],
  ]);
  const regularizedB = addMatrix2D(covarianceB, [
    [eps, 0],
    [0, eps],
  ]);
  const averageCovariance = scaleMatrix2D(addMatrix2D(regularizedA, regularizedB), 0.5);
  const inverseAverage = inverseMatrix2D(averageCovariance, eps);
  const difference = [meanB.x - meanA.x, meanB.y - meanA.y];
  const term1 = 0.125 * quadraticForm2D(difference, inverseAverage);
  const determinantAverage = Math.max(determinant2D(averageCovariance), eps);
  const determinantA = Math.max(determinant2D(regularizedA), eps);
  const determinantB = Math.max(determinant2D(regularizedB), eps);
  const term2 = 0.5 * Math.log(determinantAverage / Math.sqrt(determinantA * determinantB));

  return term1 + term2;
}

export function computeBhattacharyyaAffinity2D(samplesA, samplesB, eps = 1e-6) {
  return Math.exp(-computeBhattacharyyaDistance2D(samplesA, samplesB, eps));
}

export function computeMixtureSummary2D(samplesA, samplesB, weightA = 0.5, weightB = 0.5) {
  const totalWeight = Math.max(weightA + weightB, 1e-6);
  const normalizedWeightA = weightA / totalWeight;
  const normalizedWeightB = weightB / totalWeight;
  const meanA = meanPoint2D(samplesA);
  const meanB = meanPoint2D(samplesB);
  const covarianceA = covarianceMatrix2D(samplesA);
  const covarianceB = covarianceMatrix2D(samplesB);
  const mean = {
    x: normalizedWeightA * meanA.x + normalizedWeightB * meanB.x,
    y: normalizedWeightA * meanA.y + normalizedWeightB * meanB.y,
  };
  const deltaA = [meanA.x - mean.x, meanA.y - mean.y];
  const deltaB = [meanB.x - mean.x, meanB.y - mean.y];
  const covariance = addMatrix2D(
    scaleMatrix2D(
      addMatrix2D(covarianceA, outerProduct2D(deltaA)),
      normalizedWeightA,
    ),
    scaleMatrix2D(
      addMatrix2D(covarianceB, outerProduct2D(deltaB)),
      normalizedWeightB,
    ),
  );

  return {
    mean,
    covariance,
  };
}
