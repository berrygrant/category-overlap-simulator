import {
  covarianceMatrix2D,
  determinant2D,
  inverseMatrix2D,
  normalizeDensity,
  scaleMatrix2D,
} from './stats.js';

function gaussianKernel(value) {
  return Math.exp(-0.5 * value * value) / Math.sqrt(2 * Math.PI);
}

function quantile(sortedValues, probability) {
  if (sortedValues.length === 0) {
    return 0;
  }

  const scaledIndex = (sortedValues.length - 1) * probability;
  const lowerIndex = Math.floor(scaledIndex);
  const upperIndex = Math.ceil(scaledIndex);
  const weight = scaledIndex - lowerIndex;

  if (upperIndex === lowerIndex) {
    return sortedValues[lowerIndex];
  }

  return (
    sortedValues[lowerIndex] * (1 - weight) + sortedValues[upperIndex] * weight
  );
}

function standardDeviation(values) {
  if (values.length <= 1) {
    return 1;
  }

  const mean = values.reduce((sum, value) => sum + value, 0) / values.length;
  const variance =
    values.reduce((sum, value) => sum + (value - mean) ** 2, 0) / (values.length - 1);

  return Math.sqrt(Math.max(variance, 1e-6));
}

export function silvermanBandwidth(samples) {
  if (samples.length < 2) {
    return 0.25;
  }

  const sortedSamples = [...samples].sort((left, right) => left - right);
  const sampleSd = standardDeviation(sortedSamples);
  const iqr = quantile(sortedSamples, 0.75) - quantile(sortedSamples, 0.25);
  const robustScale = Math.min(sampleSd, iqr / 1.34) || sampleSd || 1;

  return Math.max(1.06 * robustScale * samples.length ** (-0.2), 0.08);
}

export function estimateDensity(samples, grid, providedBandwidth) {
  const bandwidth = Math.max(providedBandwidth ?? silvermanBandwidth(samples), 1e-3);
  const density = evaluateDensityAtPoints(samples, grid, bandwidth);

  return normalizeDensity(grid, density);
}

export function evaluateDensityAtPoints(samples, points, providedBandwidth) {
  const bandwidth = Math.max(providedBandwidth ?? silvermanBandwidth(samples), 1e-3);
  const normalizer = 1 / (samples.length * bandwidth);

  return points.map((xValue) => {
    let total = 0;

    for (const sample of samples) {
      total += gaussianKernel((xValue - sample) / bandwidth);
    }

    return normalizer * total;
  });
}

export function scottBandwidthMatrix2D(samples) {
  const covariance = covarianceMatrix2D(samples);
  const scalingFactor = samples.length ** (-2 / 6);

  return scaleMatrix2D(covariance, scalingFactor);
}

export function evaluateDensity2DAtPoints(samples, points, providedBandwidthMatrix) {
  const bandwidthMatrix = providedBandwidthMatrix ?? scottBandwidthMatrix2D(samples);
  const inverseBandwidth = inverseMatrix2D(bandwidthMatrix);
  const determinant = Math.max(determinant2D(bandwidthMatrix), 1e-6);
  const normalizer = 1 / (samples.length * 2 * Math.PI * Math.sqrt(determinant));

  return points.map((point) => {
    let total = 0;

    for (const sample of samples) {
      const dx = point.x - sample.x;
      const dy = point.y - sample.y;
      const quadratic =
        dx * (inverseBandwidth[0][0] * dx + inverseBandwidth[0][1] * dy) +
        dy * (inverseBandwidth[1][0] * dx + inverseBandwidth[1][1] * dy);
      total += Math.exp(-0.5 * quadratic);
    }

    return normalizer * total;
  });
}
