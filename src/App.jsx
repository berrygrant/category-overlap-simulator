import { useRef, useState } from 'react';
import ComparisonPanel from './components/ComparisonPanel.jsx';
import ContextPanel from './components/ContextPanel.jsx';
import ControlPanel from './components/ControlPanel.jsx';
import DensityPlot from './components/DensityPlot.jsx';
import EllipsePlot from './components/EllipsePlot.jsx';
import MetricsPanel from './components/MetricsPanel.jsx';
import MixtureEllipsePlot from './components/MixtureEllipsePlot.jsx';
import MixturePlot from './components/MixturePlot.jsx';
import { jensenShannonDivergence } from './utils/jsd.js';
import {
  estimateDensity,
  evaluateDensity2DAtPoints,
  evaluateDensityAtPoints,
  silvermanBandwidth,
} from './utils/kde.js';
import {
  computeBayesErrorDiscrete,
  computeBhattacharyyaAffinity1D,
  computeBhattacharyyaAffinity2D,
  computeBhattacharyyaDistance1D,
  computeBhattacharyyaDistance2D,
  computeCohensDFromSamples,
  computeDiscreteOverlapCoefficient,
  computeEuclideanDistance2D,
  computeMahalanobisDistance1D,
  computeMahalanobisDistance2D,
  computeMeanDifferenceFromSamples,
  computeMixtureSummary2D,
  computeOverlapCoefficient,
  computePillaiTrace2D,
  covarianceFromEllipseAxes,
  createSeededRng,
  createEvaluationGrid,
  ellipseAxisVectors,
  generateBivariateGaussianSample,
  generateBivariateGaussianSampleRandom,
  generateGaussianSample,
  generateGaussianSampleRandom,
  normalizeDensity,
  normalizeDiscreteMass,
} from './utils/stats.js';

const DEFAULT_PARAMETERS = {
  meanA: -1.2,
  meanB: 1.1,
  varianceA: 1.0,
  varianceB: 1.6,
  meanAY: -0.8,
  meanBY: 1.35,
  varianceAY: 1.1,
  varianceBY: 0.9,
  correlationA: -0.3,
  correlationB: 0.4,
  priorA: 0.5,
  sampleSize: 240,
};

const PARAMETER_LIMITS = {
  mean: { min: -4, max: 4 },
  variance: { min: 0.2, max: 4 },
  correlation: { min: -0.85, max: 0.85 },
  prior: { min: 0.02, max: 0.98 },
};

const PRESETS = [
  {
    key: 'higher-overlap',
    label: 'Higher overlap',
    parameters: {
      meanA: -0.7,
      meanB: 0.55,
      varianceA: 1.35,
      varianceB: 1.4,
      meanAY: -0.4,
      meanBY: 0.3,
      varianceAY: 1.25,
      varianceBY: 1.3,
      correlationA: -0.15,
      correlationB: 0.1,
      priorA: 0.5,
    },
  },
  {
    key: 'lower-overlap',
    label: 'Lower overlap',
    parameters: {
      meanA: -1.9,
      meanB: 1.9,
      varianceA: 0.7,
      varianceB: 0.75,
      meanAY: -1.45,
      meanBY: 1.65,
      varianceAY: 0.8,
      varianceBY: 0.7,
      correlationA: -0.2,
      correlationB: 0.18,
      priorA: 0.5,
    },
  },
  {
    key: 'unequal-variance',
    label: 'Unequal variance',
    parameters: {
      meanA: -1.3,
      meanB: 1.15,
      varianceA: 0.45,
      varianceB: 2.1,
      meanAY: -0.85,
      meanBY: 1.3,
      varianceAY: 0.55,
      varianceBY: 1.85,
      correlationA: -0.2,
      correlationB: 0.45,
      priorA: 0.5,
    },
  },
  {
    key: 'imbalanced-priors',
    label: 'Imbalanced priors',
    parameters: {
      meanA: -1.2,
      meanB: 1.1,
      varianceA: 1.0,
      varianceB: 1.6,
      meanAY: -0.8,
      meanBY: 1.35,
      varianceAY: 1.1,
      varianceBY: 0.9,
      correlationA: -0.3,
      correlationB: 0.4,
      priorA: 0.78,
    },
  },
];

const DISTRIBUTION_KEYS = {
  A: {
    meanX: 'meanA',
    meanY: 'meanAY',
    varianceX: 'varianceA',
    varianceY: 'varianceAY',
    correlation: 'correlationA',
  },
  B: {
    meanX: 'meanB',
    meanY: 'meanBY',
    varianceX: 'varianceB',
    varianceY: 'varianceBY',
    correlation: 'correlationB',
  },
};

const ELLIPSE_RADIUS_SCALE = Math.sqrt(5.991);
const MIN_ELLIPSE_HANDLE_LENGTH =
  Math.sqrt(PARAMETER_LIMITS.variance.min) * ELLIPSE_RADIUS_SCALE;

function clamp(value, minimum, maximum) {
  return Math.min(Math.max(value, minimum), maximum);
}

function formatPercent(value, digits = 1) {
  return `${(value * 100).toFixed(digits)}%`;
}

function vectorLength(vector) {
  return Math.hypot(vector.x, vector.y);
}

function normalizeVector(vector, fallback) {
  const length = vectorLength(vector);

  if (length < 1e-6) {
    return fallback;
  }

  return {
    x: vector.x / length,
    y: vector.y / length,
  };
}

function scaleVector(vector, scale) {
  return {
    x: vector.x * scale,
    y: vector.y * scale,
  };
}

function dotProduct(left, right) {
  return left.x * right.x + left.y * right.y;
}

function perpendicularVector(vector) {
  return {
    x: -vector.y,
    y: vector.x,
  };
}

function buildCovarianceFromParameters(varianceX, varianceY, correlation) {
  const safeVarianceX = clamp(
    varianceX,
    PARAMETER_LIMITS.variance.min,
    PARAMETER_LIMITS.variance.max,
  );
  const safeVarianceY = clamp(
    varianceY,
    PARAMETER_LIMITS.variance.min,
    PARAMETER_LIMITS.variance.max,
  );
  const safeCorrelation = clamp(
    correlation,
    PARAMETER_LIMITS.correlation.min,
    PARAMETER_LIMITS.correlation.max,
  );
  const covariance = safeCorrelation * Math.sqrt(safeVarianceX * safeVarianceY);

  return [
    [safeVarianceX, covariance],
    [covariance, safeVarianceY],
  ];
}

function covarianceToParameterValues(covariance) {
  const varianceX = clamp(
    covariance[0][0],
    PARAMETER_LIMITS.variance.min,
    PARAMETER_LIMITS.variance.max,
  );
  const varianceY = clamp(
    covariance[1][1],
    PARAMETER_LIMITS.variance.min,
    PARAMETER_LIMITS.variance.max,
  );
  const denominator = Math.sqrt(Math.max(varianceX * varianceY, 1e-6));
  const correlation = clamp(
    covariance[0][1] / denominator,
    PARAMETER_LIMITS.correlation.min,
    PARAMETER_LIMITS.correlation.max,
  );

  return {
    varianceX,
    varianceY,
    correlation,
  };
}

function updateMajorAxisCovariance(currentCovariance, meanPoint, dragPoint) {
  const { major, minor } = ellipseAxisVectors(currentCovariance, ELLIPSE_RADIUS_SCALE);
  const fallbackDirection = normalizeVector(major, { x: 1, y: 0 });
  const draggedVector = {
    x: dragPoint.x - meanPoint.x,
    y: dragPoint.y - meanPoint.y,
  };
  const majorDirection = normalizeVector(draggedVector, fallbackDirection);
  const majorLength = Math.max(vectorLength(draggedVector), MIN_ELLIPSE_HANDLE_LENGTH);
  const perpendicular = perpendicularVector(majorDirection);
  const minorSign = dotProduct(minor, perpendicular) >= 0 ? 1 : -1;
  const minorLength = Math.max(vectorLength(minor), MIN_ELLIPSE_HANDLE_LENGTH);

  return covarianceFromEllipseAxes(
    scaleVector(majorDirection, majorLength),
    scaleVector(perpendicular, minorSign * minorLength),
    ELLIPSE_RADIUS_SCALE,
  );
}

function updateMinorAxisCovariance(currentCovariance, meanPoint, dragPoint) {
  const { major, minor } = ellipseAxisVectors(currentCovariance, ELLIPSE_RADIUS_SCALE);
  const majorDirection = normalizeVector(major, { x: 1, y: 0 });
  const perpendicular = perpendicularVector(majorDirection);
  const draggedVector = {
    x: dragPoint.x - meanPoint.x,
    y: dragPoint.y - meanPoint.y,
  };
  const projectedLength = dotProduct(draggedVector, perpendicular);
  const sign =
    Math.abs(projectedLength) < 1e-6
      ? dotProduct(minor, perpendicular) >= 0
        ? 1
        : -1
      : Math.sign(projectedLength);
  const minorLength = Math.max(Math.abs(projectedLength), MIN_ELLIPSE_HANDLE_LENGTH);
  const majorLength = Math.max(vectorLength(major), MIN_ELLIPSE_HANDLE_LENGTH);

  return covarianceFromEllipseAxes(
    scaleVector(majorDirection, majorLength),
    scaleVector(perpendicular, sign * minorLength),
    ELLIPSE_RADIUS_SCALE,
  );
}

function compressPositiveMetric(value) {
  if (!Number.isFinite(value) || value <= 0) {
    return 0;
  }

  return value / (1 + value);
}

function createMetric(key, label, value, formatter, suffix, description, origin) {
  return {
    key,
    label,
    value,
    formatter,
    suffix,
    description,
    origin,
  };
}

function createSimulationCounts(totalCount, priorA) {
  const safeTotal = Math.max(Math.round(totalCount), 2);
  const countA = Math.min(safeTotal - 1, Math.max(1, Math.round(safeTotal * priorA)));

  return {
    countA,
    countB: safeTotal - countA,
  };
}

function createSimulationSeed(mode, parameters, priorA) {
  const values = [
    mode,
    parameters.meanA,
    parameters.meanB,
    parameters.varianceA,
    parameters.varianceB,
    parameters.meanAY,
    parameters.meanBY,
    parameters.varianceAY,
    parameters.varianceBY,
    parameters.correlationA,
    parameters.correlationB,
    priorA,
    parameters.sampleSize,
  ];
  let hash = 2166136261;

  for (const value of values) {
    const text = typeof value === 'number' ? value.toFixed(4) : `${value}`;

    for (let index = 0; index < text.length; index += 1) {
      hash ^= text.charCodeAt(index);
      hash = Math.imul(hash, 16777619);
    }
  }

  return hash >>> 0;
}

function classifyDensityPoint(densityA, densityB, priorA, priorB) {
  const weightedA = priorA * densityA;
  const weightedB = priorB * densityB;
  const total = weightedA + weightedB;
  const posteriorA = total > 0 ? weightedA / total : priorA;
  const posteriorB = total > 0 ? weightedB / total : priorB;

  return {
    posteriorA,
    posteriorB,
    predicted: weightedA >= weightedB ? 'A' : 'B',
  };
}

function create1DSimulatedTokens(
  parameters,
  priorA,
  priorB,
  referenceSampleA,
  referenceSampleB,
  bandwidthA,
  bandwidthB,
) {
  const { countA, countB } = createSimulationCounts(parameters.sampleSize, priorA);
  const rng = createSeededRng(createSimulationSeed('1d', parameters, priorA));
  const sourceTokensA = generateGaussianSampleRandom(
    parameters.meanA,
    parameters.varianceA,
    countA,
    rng,
  );
  const sourceTokensB = generateGaussianSampleRandom(
    parameters.meanB,
    parameters.varianceB,
    countB,
    rng,
  );
  const xValues = [...sourceTokensA, ...sourceTokensB];
  const densityAtTokensA = evaluateDensityAtPoints(referenceSampleA, xValues, bandwidthA);
  const densityAtTokensB = evaluateDensityAtPoints(referenceSampleB, xValues, bandwidthB);

  return xValues.map((x, index) => {
    const source = index < sourceTokensA.length ? 'A' : 'B';
    const classification = classifyDensityPoint(
      densityAtTokensA[index],
      densityAtTokensB[index],
      priorA,
      priorB,
    );

    return {
      id: index + 1,
      x,
      source,
      correct: classification.predicted === source,
      ...classification,
    };
  });
}

function create2DSimulatedTokens(parameters, priorA, priorB, referenceSampleA, referenceSampleB) {
  const { countA, countB } = createSimulationCounts(parameters.sampleSize, priorA);
  const rng = createSeededRng(createSimulationSeed('2d', parameters, priorA));
  const sourceTokensA = generateBivariateGaussianSampleRandom(
    parameters.meanA,
    parameters.meanAY,
    parameters.varianceA,
    parameters.varianceAY,
    parameters.correlationA,
    countA,
    rng,
  );
  const sourceTokensB = generateBivariateGaussianSampleRandom(
    parameters.meanB,
    parameters.meanBY,
    parameters.varianceB,
    parameters.varianceBY,
    parameters.correlationB,
    countB,
    rng,
  );
  const points = [...sourceTokensA, ...sourceTokensB];
  const densityAtTokensA = evaluateDensity2DAtPoints(referenceSampleA, points);
  const densityAtTokensB = evaluateDensity2DAtPoints(referenceSampleB, points);

  return points.map((point, index) => {
    const source = index < sourceTokensA.length ? 'A' : 'B';
    const classification = classifyDensityPoint(
      densityAtTokensA[index],
      densityAtTokensB[index],
      priorA,
      priorB,
    );

    return {
      id: index + 1,
      x: point.x,
      y: point.y,
      source,
      correct: classification.predicted === source,
      ...classification,
    };
  });
}

function findDecisionBoundaries(grid, densityA, densityB) {
  const boundaries = [];

  for (let index = 0; index < grid.length - 1; index += 1) {
    const differenceLeft = densityA[index] - densityB[index];
    const differenceRight = densityA[index + 1] - densityB[index + 1];

    if (Math.abs(differenceLeft) < 1e-9) {
      boundaries.push(grid[index]);
      continue;
    }

    if (differenceLeft * differenceRight > 0) {
      continue;
    }

    const denominator = differenceLeft - differenceRight;
    const interpolation = Math.abs(denominator) < 1e-9 ? 0 : differenceLeft / denominator;
    boundaries.push(grid[index] + interpolation * (grid[index + 1] - grid[index]));
  }

  return boundaries.filter((value, index) => {
    const previous = boundaries[index - 1];
    return previous === undefined || Math.abs(value - previous) > 1e-3;
  });
}

function describe1DState(overlapArea, bayesAccuracy, priorA, priorB) {
  return `In this simulation, the two modeled cue distributions share ${overlapArea.toFixed(
    3,
  )} of their conditional density. Under the current category prevalences (${formatPercent(
    priorA,
  )} for A and ${formatPercent(
    priorB,
  )} for B), the Bayes-optimal classifier reaches ${formatPercent(
    bayesAccuracy,
  )} accuracy.`;
}

function describe2DState(overlapArea, bayesAccuracy, priorA, priorB) {
  return `In this simulation, the two modeled two-cue distributions share ${overlapArea.toFixed(
    3,
  )} of their pooled normalized mass. Under the current category prevalences (${formatPercent(
    priorA,
  )} for A and ${formatPercent(
    priorB,
  )} for B), the Bayes-optimal classifier reaches ${formatPercent(
    bayesAccuracy,
  )} accuracy.`;
}

function downloadBlob(filename, blob) {
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  document.body.append(anchor);
  anchor.click();
  anchor.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 0);
}

function serializeSvg(svgElement) {
  const clone = svgElement.cloneNode(true);
  clone.setAttribute('xmlns', 'http://www.w3.org/2000/svg');
  clone.setAttribute('xmlns:xlink', 'http://www.w3.org/1999/xlink');
  clone.setAttribute('version', '1.1');
  clone.setAttribute('style', 'background: #fffdf8;');

  return new XMLSerializer().serializeToString(clone);
}

function exportSvgFigure(svgElement, filename) {
  if (!svgElement) {
    return;
  }

  const serialized = serializeSvg(svgElement);
  downloadBlob(filename, new Blob([serialized], { type: 'image/svg+xml;charset=utf-8' }));
}

async function exportPngFigure(svgElement, filename) {
  if (!svgElement) {
    return;
  }

  const serialized = serializeSvg(svgElement);
  const svgBlob = new Blob([serialized], { type: 'image/svg+xml;charset=utf-8' });
  const objectUrl = URL.createObjectURL(svgBlob);

  try {
    const image = await new Promise((resolve, reject) => {
      const nextImage = new Image();
      nextImage.onload = () => resolve(nextImage);
      nextImage.onerror = reject;
      nextImage.src = objectUrl;
    });
    const viewBox = svgElement.viewBox.baseVal;
    const width = Math.max(Math.round(viewBox.width || svgElement.clientWidth || 760), 1);
    const height = Math.max(Math.round(viewBox.height || svgElement.clientHeight || 360), 1);
    const scale = 2;
    const canvas = document.createElement('canvas');
    canvas.width = width * scale;
    canvas.height = height * scale;
    const context = canvas.getContext('2d');

    if (!context) {
      return;
    }

    context.scale(scale, scale);
    context.fillStyle = '#fffdf8';
    context.fillRect(0, 0, width, height);
    context.drawImage(image, 0, 0, width, height);

    const pngBlob = await new Promise((resolve) => canvas.toBlob(resolve, 'image/png'));

    if (pngBlob) {
      downloadBlob(filename, pngBlob);
    }
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}

function createCsvMetadata(parameters, priorA, priorB, mode, tokenCount) {
  const metadata = [
    ['mode', mode],
    ['mean_a', parameters.meanA.toFixed(4)],
    ['mean_b', parameters.meanB.toFixed(4)],
    ['variance_a', parameters.varianceA.toFixed(4)],
    ['variance_b', parameters.varianceB.toFixed(4)],
    ['prior_a', priorA.toFixed(4)],
    ['prior_b', priorB.toFixed(4)],
    ['kde_sample_size_per_category', `${Math.round(parameters.sampleSize)}`],
    ['simulated_token_count', `${tokenCount}`],
  ];

  if (mode === '2d') {
    metadata.push(
      ['mean_a_cue_2', parameters.meanAY.toFixed(4)],
      ['mean_b_cue_2', parameters.meanBY.toFixed(4)],
      ['variance_a_cue_2', parameters.varianceAY.toFixed(4)],
      ['variance_b_cue_2', parameters.varianceBY.toFixed(4)],
      ['correlation_a', parameters.correlationA.toFixed(4)],
      ['correlation_b', parameters.correlationB.toFixed(4)],
    );
  }

  return metadata.map(([key, value]) => `# ${key}=${value}`);
}

function exportSimulationCsv(mode, parameters, priorA, priorB, tokens) {
  const metadataLines = createCsvMetadata(parameters, priorA, priorB, mode, tokens.length);
  const header =
    mode === '2d'
      ? 'token_id,source_category,optimal_assignment,correct_under_model,posterior_a,posterior_b,cue_1,cue_2'
      : 'token_id,source_category,optimal_assignment,correct_under_model,posterior_a,posterior_b,acoustic_cue_value';
  const body = tokens
    .map((token) =>
      mode === '2d'
        ? [
            token.id,
            token.source,
            token.predicted,
            token.correct,
            token.posteriorA.toFixed(6),
            token.posteriorB.toFixed(6),
            token.x.toFixed(6),
            token.y.toFixed(6),
          ].join(',')
        : [
            token.id,
            token.source,
            token.predicted,
            token.correct,
            token.posteriorA.toFixed(6),
            token.posteriorB.toFixed(6),
            token.x.toFixed(6),
          ].join(','),
    )
    .join('\n');

  downloadBlob(
    `category-overlap-simulator-${mode}-simulated-samples.csv`,
    new Blob([[...metadataLines, header, body].join('\n')], {
      type: 'text/csv;charset=utf-8',
    }),
  );
}

export default function App() {
  const [analysisMode, setAnalysisMode] = useState('1d');
  const [parameters, setParameters] = useState(DEFAULT_PARAMETERS);
  const [showSimulatedTokens, setShowSimulatedTokens] = useState(false);
  const densityPlotRef = useRef(null);
  const ellipsePlotRef = useRef(null);
  const is2D = analysisMode === '2d';
  const priorA = clamp(
    parameters.priorA ?? DEFAULT_PARAMETERS.priorA,
    PARAMETER_LIMITS.prior.min,
    PARAMETER_LIMITS.prior.max,
  );
  const priorB = 1 - priorA;

  function handleParametersChange(updater) {
    setParameters((previous) => {
      const next = typeof updater === 'function' ? updater(previous) : updater;

      return {
        ...next,
        priorA: clamp(
          next.priorA ?? previous.priorA ?? DEFAULT_PARAMETERS.priorA,
          PARAMETER_LIMITS.prior.min,
          PARAMETER_LIMITS.prior.max,
        ),
      };
    });
  }

  function handleApplyPreset(nextPreset) {
    handleParametersChange((previous) => ({
      ...previous,
      ...nextPreset.parameters,
    }));
  }

  function handle1DCenterDrag(distribution, nextMean) {
    const key = DISTRIBUTION_KEYS[distribution].meanX;

    handleParametersChange((previous) => ({
      ...previous,
      [key]: clamp(nextMean, PARAMETER_LIMITS.mean.min, PARAMETER_LIMITS.mean.max),
    }));
  }

  function handle1DEdgeDrag(distribution, nextEdgeX) {
    const keys = DISTRIBUTION_KEYS[distribution];

    handleParametersChange((previous) => {
      const mean = previous[keys.meanX];
      const nextVariance = clamp(
        Math.abs(nextEdgeX - mean) ** 2,
        PARAMETER_LIMITS.variance.min,
        PARAMETER_LIMITS.variance.max,
      );

      return {
        ...previous,
        [keys.varianceX]: nextVariance,
      };
    });
  }

  function handle2DCenterDrag(distribution, nextCenterPoint) {
    const keys = DISTRIBUTION_KEYS[distribution];

    handleParametersChange((previous) => ({
      ...previous,
      [keys.meanX]: clamp(nextCenterPoint.x, PARAMETER_LIMITS.mean.min, PARAMETER_LIMITS.mean.max),
      [keys.meanY]: clamp(nextCenterPoint.y, PARAMETER_LIMITS.mean.min, PARAMETER_LIMITS.mean.max),
    }));
  }

  function handle2DAxisDrag(distribution, axis, dragPoint) {
    const keys = DISTRIBUTION_KEYS[distribution];

    handleParametersChange((previous) => {
      const meanPoint = {
        x: previous[keys.meanX],
        y: previous[keys.meanY],
      };
      const currentCovariance = buildCovarianceFromParameters(
        previous[keys.varianceX],
        previous[keys.varianceY],
        previous[keys.correlation],
      );
      const nextCovariance =
        axis === 'major'
          ? updateMajorAxisCovariance(currentCovariance, meanPoint, dragPoint)
          : updateMinorAxisCovariance(currentCovariance, meanPoint, dragPoint);
      const nextValues = covarianceToParameterValues(nextCovariance);

      return {
        ...previous,
        [keys.varianceX]: nextValues.varianceX,
        [keys.varianceY]: nextValues.varianceY,
        [keys.correlation]: nextValues.correlation,
      };
    });
  }

  async function handleExportSvg() {
    exportSvgFigure(
      is2D ? ellipsePlotRef.current : densityPlotRef.current,
      `category-overlap-simulator-${analysisMode}-figure.svg`,
    );
  }

  async function handleExportPng() {
    await exportPngFigure(
      is2D ? ellipsePlotRef.current : densityPlotRef.current,
      `category-overlap-simulator-${analysisMode}-figure.png`,
    );
  }

  let lede;
  let metricSections;
  let comparisonRows;
  let description;
  let methodNote;
  let plotPanels;
  let simulatedTokens = [];

  if (!is2D) {
    const grid = createEvaluationGrid(parameters);
    const referenceSampleA = generateGaussianSample(
      parameters.meanA,
      parameters.varianceA,
      parameters.sampleSize,
    );
    const referenceSampleB = generateGaussianSample(
      parameters.meanB,
      parameters.varianceB,
      parameters.sampleSize,
    );
    const bandwidthA = silvermanBandwidth(referenceSampleA);
    const bandwidthB = silvermanBandwidth(referenceSampleB);
    const densityA = normalizeDensity(
      grid,
      estimateDensity(referenceSampleA, grid, bandwidthA),
    );
    const densityB = normalizeDensity(
      grid,
      estimateDensity(referenceSampleB, grid, bandwidthB),
    );
    const weightedDensityA = densityA.map((value) => priorA * value);
    const weightedDensityB = densityB.map((value) => priorB * value);
    const overlap = weightedDensityA.map((value, index) => Math.min(value, weightedDensityB[index]));
    const totalDensity = weightedDensityA.map((value, index) => value + weightedDensityB[index]);
    const evaluationPoints = [...referenceSampleA, ...referenceSampleB];
    const probabilityA = normalizeDiscreteMass(
      evaluateDensityAtPoints(referenceSampleA, evaluationPoints, bandwidthA),
    );
    const probabilityB = normalizeDiscreteMass(
      evaluateDensityAtPoints(referenceSampleB, evaluationPoints, bandwidthB),
    );
    const jsd = jensenShannonDivergence(probabilityA, probabilityB);
    const overlapArea = computeOverlapCoefficient(grid, densityA, densityB);
    const bayesError = computeOverlapCoefficient(grid, weightedDensityA, weightedDensityB);
    const bayesAccuracy = 1 - bayesError;
    const meanDifference = computeMeanDifferenceFromSamples(referenceSampleA, referenceSampleB);
    const cohensD = computeCohensDFromSamples(referenceSampleA, referenceSampleB);
    const mahalanobisDistance = computeMahalanobisDistance1D(referenceSampleA, referenceSampleB);
    const bhattacharyyaDistance = computeBhattacharyyaDistance1D(
      referenceSampleA,
      referenceSampleB,
    );
    const bhattacharyyaAffinity = computeBhattacharyyaAffinity1D(
      referenceSampleA,
      referenceSampleB,
    );
    const decisionBoundaries = findDecisionBoundaries(grid, weightedDensityA, weightedDensityB);

    simulatedTokens = create1DSimulatedTokens(
      parameters,
      priorA,
      priorB,
      referenceSampleA,
      referenceSampleB,
      bandwidthA,
      bandwidthB,
    );
    lede =
      'Explore how two modeled category distributions differ as means, variances, and prevalences change. Jensen-Shannon divergence stays as an information-theoretic summary of dissimilarity, while overlap and Bayes-optimal accuracy describe the current simulation state under explicit assumptions.';
    description = describe1DState(overlapArea, bayesAccuracy, priorA, priorB);
    methodNote =
      'JSD remains the existing pooled discrete-KDE computation. Overlap area is computed from the displayed conditional KDEs, and Bayes-optimal accuracy/error are computed from those densities after weighting by the current category prevalences. Bayes-optimal accuracy is the best achievable accuracy under this simulator, not observed human performance.';
    metricSections = [
      {
        title: 'Core summaries',
        metrics: [
          createMetric(
            'jsd',
            'Jensen-Shannon divergence',
            jsd,
            (value) => value.toFixed(3),
            'bits',
            'A symmetric, finite measure of dissimilarity between probability distributions. Here it summarizes how different the two modeled category distributions are.',
            'Information theory; computed here with the existing pooled discrete-KDE workflow.',
          ),
          createMetric(
            'overlap',
            'Modeled overlap area',
            overlapArea,
            (value) => value.toFixed(3),
            'shared density',
            'The area shared by the two modeled conditional densities. Larger values mean more overlap in the current cue-space simulation.',
            'Continuous overlap coefficient; computed as the integral of min(f_A, f_B).',
          ),
          createMetric(
            'bayes-accuracy',
            'Bayes-optimal accuracy',
            bayesAccuracy,
            (value) => formatPercent(value),
            'under current priors',
            'The best achievable classification accuracy under the current two-category model and prevalences. It is a model-based upper bound, not observed human performance.',
            'Bayesian decision theory applied to the displayed densities and category prevalences.',
          ),
          createMetric(
            'bayes-error',
            'Bayes error',
            bayesError,
            (value) => formatPercent(value),
            'expected confusion',
            'The expected classification error for the Bayes-optimal classifier under the current model assumptions and prevalences.',
            'For two categories with 0-1 loss, this equals the overlap of the prior-weighted densities.',
          ),
        ],
      },
      {
        title: 'Additional summaries',
        metrics: [
          createMetric(
            'mean-diff',
            'Mean difference (B - A)',
            meanDifference,
            (value) => value.toFixed(2),
            'cue units',
            'The raw difference between the two modeled category means on the current acoustic cue axis.',
            'Descriptive summary of the simulated category centers.',
          ),
          createMetric(
            'cohens-d',
            "Cohen's d",
            cohensD,
            (value) => value.toFixed(2),
            'standardized shift',
            'The mean difference standardized by pooled within-category spread.',
            'Classical effect-size summary.',
          ),
          createMetric(
            'mahal',
            'Mahalanobis distance',
            mahalanobisDistance,
            (value) => value.toFixed(3),
            'overall covariance',
            'Mean separation scaled by overall spread in the current simulation.',
            'Multivariate statistics; the 1D case reduces to variance-scaled distance.',
          ),
          createMetric(
            'bhatt',
            'Bhattacharyya distance',
            bhattacharyyaDistance,
            (value) => value.toFixed(3),
            'normal approximation',
            'A Gaussian-approximation summary that combines location differences and spread mismatch.',
            'Statistical classification and information geometry.',
          ),
        ],
      },
    ];
    comparisonRows = [
      {
        key: 'jsd',
        label: 'Jensen-Shannon divergence',
        displayValue: `${jsd.toFixed(3)} bits`,
        normalizedValue: jsd,
        note: 'symmetric, finite dissimilarity summary for the modeled distributions',
        color: '#0b7285',
      },
      {
        key: 'overlap',
        label: '1 - overlap area',
        displayValue: `${(1 - overlapArea).toFixed(3)}`,
        normalizedValue: 1 - overlapArea,
        note: 'larger values mean less shared conditional density in this simulation',
        color: '#2a6955',
      },
      {
        key: 'bayes-accuracy',
        label: 'Bayes-optimal accuracy',
        displayValue: formatPercent(bayesAccuracy),
        normalizedValue: bayesAccuracy,
        note: 'depends on the current modeled densities and category prevalences',
        color: '#8a6b39',
      },
      {
        key: 'mahal',
        label: 'Mahalanobis distance',
        displayValue: mahalanobisDistance.toFixed(3),
        normalizedValue: compressPositiveMetric(mahalanobisDistance),
        note: 'mean separation scaled by overall covariance',
        color: '#5b7f4a',
      },
      {
        key: 'bhatt',
        label: 'Bhattacharyya distance',
        displayValue: bhattacharyyaDistance.toFixed(3),
        normalizedValue: 1 - bhattacharyyaAffinity,
        note: 'Gaussian-approximation separation summary',
        color: '#b0743f',
      },
    ];
    plotPanels = (
      <>
        <div className="panel">
          <div className="panel-header panel-header-wrap">
            <div>
              <h2>Category densities</h2>
              <p>
                Prevalence-weighted density display for two modeled categories. The acoustic cue
                axis can stand in for VOT, F1, a spectral cue value, or another one-dimensional
                cue.
              </p>
            </div>
            <div className="panel-actions">
              <button className="secondary-button" type="button" onClick={handleExportSvg}>
                Export SVG
              </button>
              <button className="secondary-button" type="button" onClick={handleExportPng}>
                Export PNG
              </button>
            </div>
          </div>
          <div className="plot-legend">
            <span className="legend-chip legend-a">Category A density</span>
            <span className="legend-chip legend-b">Category B density</span>
            <span className="legend-chip legend-overlap">Expected confusion</span>
            {showSimulatedTokens ? (
              <span className="legend-chip legend-token">
                Simulated tokens: shape = source, fill = optimal assignment
              </span>
            ) : null}
          </div>
          <DensityPlot
            ref={densityPlotRef}
            grid={grid}
            densityA={weightedDensityA}
            densityB={weightedDensityB}
            overlap={overlap}
            decisionBoundaries={decisionBoundaries}
            meanA={parameters.meanA}
            meanB={parameters.meanB}
            varianceA={parameters.varianceA}
            varianceB={parameters.varianceB}
            showSimulatedTokens={showSimulatedTokens}
            simulatedTokens={simulatedTokens}
            onDragMeanA={(value) => handle1DCenterDrag('A', value)}
            onDragMeanB={(value) => handle1DCenterDrag('B', value)}
            onDragVarianceA={(value) => handle1DEdgeDrag('A', value)}
            onDragVarianceB={(value) => handle1DEdgeDrag('B', value)}
          />
          <p className="panel-footnote">
            The shaded overlap is the overlap of the prior-weighted densities, so it matches the
            Bayes error under the current model assumptions.
          </p>
        </div>

        <div className="panel">
          <div className="panel-header">
            <div>
              <h2>Prevalence-weighted total density</h2>
              <p>
                The total modeled cue density, πA P(x) + πB Q(x), under the current prevalence
                settings.
              </p>
            </div>
          </div>
          <MixturePlot
            grid={grid}
            mixture={totalDensity}
            densityA={weightedDensityA}
            densityB={weightedDensityB}
          />
        </div>
      </>
    );
  } else {
    const samplesA = generateBivariateGaussianSample(
      parameters.meanA,
      parameters.meanAY,
      parameters.varianceA,
      parameters.varianceAY,
      parameters.correlationA,
      parameters.sampleSize,
    );
    const samplesB = generateBivariateGaussianSample(
      parameters.meanB,
      parameters.meanBY,
      parameters.varianceB,
      parameters.varianceBY,
      parameters.correlationB,
      parameters.sampleSize,
    );
    const meanA = {
      x: parameters.meanA,
      y: parameters.meanAY,
    };
    const meanB = {
      x: parameters.meanB,
      y: parameters.meanBY,
    };
    const covarianceA = buildCovarianceFromParameters(
      parameters.varianceA,
      parameters.varianceAY,
      parameters.correlationA,
    );
    const covarianceB = buildCovarianceFromParameters(
      parameters.varianceB,
      parameters.varianceBY,
      parameters.correlationB,
    );
    const mixtureSummary = computeMixtureSummary2D(samplesA, samplesB, priorA, priorB);
    const evaluationPoints = [...samplesA, ...samplesB];
    const densityAtPointsA = evaluateDensity2DAtPoints(samplesA, evaluationPoints);
    const densityAtPointsB = evaluateDensity2DAtPoints(samplesB, evaluationPoints);
    const probabilityA = normalizeDiscreteMass(densityAtPointsA);
    const probabilityB = normalizeDiscreteMass(densityAtPointsB);
    const jsd = jensenShannonDivergence(probabilityA, probabilityB);
    const overlapArea = computeDiscreteOverlapCoefficient(probabilityA, probabilityB);
    const bayesError = computeBayesErrorDiscrete(probabilityA, probabilityB, priorA, priorB);
    const bayesAccuracy = 1 - bayesError;
    const euclideanDistance = computeEuclideanDistance2D(samplesA, samplesB);
    const mahalanobisDistance = computeMahalanobisDistance2D(samplesA, samplesB);
    const pillaiTrace = computePillaiTrace2D(samplesA, samplesB);
    const bhattacharyyaDistance = computeBhattacharyyaDistance2D(samplesA, samplesB);
    const bhattacharyyaAffinity = computeBhattacharyyaAffinity2D(samplesA, samplesB);

    simulatedTokens = create2DSimulatedTokens(parameters, priorA, priorB, samplesA, samplesB);
    lede =
      'Explore a two-cue version of the same simulator. JSD summarizes modeled distributional dissimilarity, while overlap and Bayes-optimal accuracy respond to the current cue geometry and category prevalences.';
    description = describe2DState(overlapArea, bayesAccuracy, priorA, priorB);
    methodNote =
      'The 2D summaries use pooled-point bivariate KDE for JSD, overlap, and Bayes-optimal accuracy. Bayes-optimal accuracy is again the best achievable accuracy under this simulator and its current category prevalences, not a claim about observed listener performance.';
    metricSections = [
      {
        title: 'Core summaries',
        metrics: [
          createMetric(
            'jsd-2d',
            'Jensen-Shannon divergence',
            jsd,
            (value) => value.toFixed(3),
            'bits',
            'A symmetric, finite measure of dissimilarity between probability distributions. Here it summarizes how different the two modeled two-cue distributions are.',
            'Information theory; computed here from pooled-point bivariate KDE masses.',
          ),
          createMetric(
            'overlap-2d',
            'Modeled overlap',
            overlapArea,
            (value) => value.toFixed(3),
            'shared normalized mass',
            'A pooled-point overlap summary for the current two-cue simulation. Larger values mean more modeled overlap.',
            'Discrete overlap coefficient on pooled evaluation points.',
          ),
          createMetric(
            'bayes-accuracy-2d',
            'Bayes-optimal accuracy',
            bayesAccuracy,
            (value) => formatPercent(value),
            'under current priors',
            'The best achievable classification accuracy under the current two-category model and prevalences. It is a model-based upper bound, not observed human performance.',
            'Bayesian decision theory applied to the pooled-point KDE approximation.',
          ),
          createMetric(
            'bayes-error-2d',
            'Bayes error',
            bayesError,
            (value) => formatPercent(value),
            'expected confusion',
            'The expected classification error for the Bayes-optimal classifier under the current two-cue model assumptions and prevalences.',
            'For two categories with 0-1 loss, this is the overlap of the prior-weighted pooled-point masses.',
          ),
        ],
      },
      {
        title: 'Additional summaries',
        metrics: [
          createMetric(
            'euclidean-2d',
            '2D centroid distance',
            euclideanDistance,
            (value) => value.toFixed(2),
            'cue-space units',
            'The straight-line distance between the two modeled centroids in the current two-cue space.',
            'Euclidean geometry.',
          ),
          createMetric(
            'mahal-2d',
            'Mahalanobis distance',
            mahalanobisDistance,
            (value) => value.toFixed(3),
            'pooled covariance',
            'Centroid separation after accounting for spread, orientation, and covariance structure.',
            'Multivariate statistics and discriminant analysis.',
          ),
          createMetric(
            'pillai-2d',
            'Pillai trace',
            pillaiTrace,
            (value) => value.toFixed(3),
            'multivariate trace',
            'A multivariate summary of how much variance in the current cue space is associated with category membership.',
            'MANOVA family summary.',
          ),
          createMetric(
            'bhatt-2d',
            'Bhattacharyya distance',
            bhattacharyyaDistance,
            (value) => value.toFixed(3),
            'normal approximation',
            'A Gaussian-approximation summary that combines centroid differences and covariance mismatch.',
            'Statistical classification and information geometry.',
          ),
        ],
      },
    ];
    comparisonRows = [
      {
        key: 'jsd-2d',
        label: 'Jensen-Shannon divergence',
        displayValue: `${jsd.toFixed(3)} bits`,
        normalizedValue: jsd,
        note: 'symmetric, finite dissimilarity summary for the modeled distributions',
        color: '#0b7285',
      },
      {
        key: 'overlap-2d',
        label: '1 - overlap',
        displayValue: `${(1 - overlapArea).toFixed(3)}`,
        normalizedValue: 1 - overlapArea,
        note: 'larger values mean less pooled-point overlap in this simulation',
        color: '#2a6955',
      },
      {
        key: 'bayes-accuracy-2d',
        label: 'Bayes-optimal accuracy',
        displayValue: formatPercent(bayesAccuracy),
        normalizedValue: bayesAccuracy,
        note: 'depends on current modeled cue geometry and category prevalences',
        color: '#8a6b39',
      },
      {
        key: 'mahal-2d',
        label: 'Mahalanobis distance',
        displayValue: mahalanobisDistance.toFixed(3),
        normalizedValue: compressPositiveMetric(mahalanobisDistance),
        note: 'centroid separation scaled by pooled covariance structure',
        color: '#5b7f4a',
      },
      {
        key: 'bhatt-2d',
        label: 'Bhattacharyya distance',
        displayValue: bhattacharyyaDistance.toFixed(3),
        normalizedValue: 1 - bhattacharyyaAffinity,
        note: 'Gaussian-approximation separation summary',
        color: '#b0743f',
      },
    ];
    plotPanels = (
      <>
        <div className="panel">
          <div className="panel-header panel-header-wrap">
            <div>
              <h2>Two-cue category view</h2>
              <p>
                A two-cue extension of the simulator with draggable centroids and covariance
                contours. This remains a simplified model of speech categorization.
              </p>
            </div>
            <div className="panel-actions">
              <button className="secondary-button" type="button" onClick={handleExportSvg}>
                Export SVG
              </button>
              <button className="secondary-button" type="button" onClick={handleExportPng}>
                Export PNG
              </button>
            </div>
          </div>
          <div className="plot-legend">
            <span className="legend-chip legend-a">Category A</span>
            <span className="legend-chip legend-b">Category B</span>
            <span className="legend-chip legend-ellipse">95% contour</span>
            {showSimulatedTokens ? (
              <span className="legend-chip legend-token">
                Simulated tokens: shape = source, fill = optimal assignment
              </span>
            ) : null}
          </div>
          <EllipsePlot
            ref={ellipsePlotRef}
            samplesA={samplesA}
            samplesB={samplesB}
            meanA={meanA}
            meanB={meanB}
            covarianceA={covarianceA}
            covarianceB={covarianceB}
            showSimulatedTokens={showSimulatedTokens}
            simulatedTokens={simulatedTokens}
            onDragCenterA={(point) => handle2DCenterDrag('A', point)}
            onDragCenterB={(point) => handle2DCenterDrag('B', point)}
            onDragMajorA={(point) => handle2DAxisDrag('A', 'major', point)}
            onDragMajorB={(point) => handle2DAxisDrag('B', 'major', point)}
            onDragMinorA={(point) => handle2DAxisDrag('A', 'minor', point)}
            onDragMinorB={(point) => handle2DAxisDrag('B', 'minor', point)}
          />
        </div>

        <div className="panel">
          <div className="panel-header">
            <div>
              <h2>Prevalence-weighted summary contour</h2>
              <p>
                A prevalence-weighted summary of the current two-cue model, shown with the two
                source contours as references.
              </p>
            </div>
            <div className="plot-legend">
              <span className="legend-chip legend-mix">Weighted summary</span>
            </div>
          </div>
          <MixtureEllipsePlot
            meanA={meanA}
            meanB={meanB}
            covarianceA={covarianceA}
            covarianceB={covarianceB}
            mixtureMean={mixtureSummary.mean}
            mixtureCovariance={mixtureSummary.covariance}
          />
        </div>
      </>
    );
  }

  function handleExportCsv() {
    exportSimulationCsv(analysisMode, parameters, priorA, priorB, simulatedTokens);
  }

  return (
    <div className="app-shell">
      <header className="hero panel">
        <div className="hero-copy">
          <p className="eyebrow">Interactive Category-Density Simulator</p>
          <h1>Category Overlap Simulator</h1>
          <p className="lede">{lede}</p>
        </div>

        <div className="formula-card">
          <p className="formula-label">Jensen-Shannon divergence</p>
          <p className="formula-text">JSD(P || Q) = 0.5 KL(P || M) + 0.5 KL(Q || M)</p>
          <p className="formula-note">
            with M = 0.5 (P + Q). JSD is symmetric and finite; here it summarizes modeled
            distributional dissimilarity.
          </p>
        </div>
      </header>

      <main className="dashboard">
        <aside className="sidebar">
          <ControlPanel
            mode={analysisMode}
            parameters={{ ...parameters, priorA }}
            defaultParameters={DEFAULT_PARAMETERS}
            presets={PRESETS}
            showSimulatedTokens={showSimulatedTokens}
            onToggleSimulatedTokens={() => setShowSimulatedTokens((previous) => !previous)}
            onExportCsv={handleExportCsv}
            onApplyPreset={handleApplyPreset}
            onChange={handleParametersChange}
            onModeChange={setAnalysisMode}
          />
          <MetricsPanel
            sections={metricSections}
            description={description}
            methodNote={methodNote}
          />
          <ContextPanel />
        </aside>

        <section className="plots">
          {plotPanels}
          <ComparisonPanel rows={comparisonRows} />
        </section>
      </main>
    </div>
  );
}
