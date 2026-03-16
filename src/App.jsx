import { useState } from 'react';
import ComparisonPanel from './components/ComparisonPanel.jsx';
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
  computeBhattacharyyaAffinity1D,
  computeBhattacharyyaAffinity2D,
  computeBhattacharyyaDistance1D,
  computeBhattacharyyaDistance2D,
  computeCohensDFromSamples,
  computeDiscreteOverlapCoefficient,
  computeEuclideanDistance1D,
  computeEuclideanDistance2D,
  computeMahalanobisDistance1D,
  computeMahalanobisDistance2D,
  computeMeanDifferenceFromSamples,
  computeMixtureSummary2D,
  computePillaiTrace1D,
  computePillaiTrace2D,
  covarianceFromEllipseAxes,
  createEvaluationGrid,
  ellipseAxisVectors,
  generateBivariateGaussianSample,
  generateGaussianSample,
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
  sampleSize: 240,
};

const PARAMETER_LIMITS = {
  mean: { min: -4, max: 4 },
  variance: { min: 0.2, max: 4 },
  correlation: { min: -0.85, max: 0.85 },
};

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

function describeDivergence(jsd, overlapCoefficient) {
  if (jsd < 0.08 && overlapCoefficient > 0.78) {
    return 'The categories remain highly similar: most of their probability mass still overlaps.';
  }

  if (jsd < 0.18 && overlapCoefficient > 0.55) {
    return 'The categories are separating, but they still share a substantial region of common density.';
  }

  return 'The categories are noticeably diverging: shared mass is shrinking and separation is easier to distinguish.';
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

export default function App() {
  const [analysisMode, setAnalysisMode] = useState('1d');
  const [parameters, setParameters] = useState(DEFAULT_PARAMETERS);

  function handle1DCenterDrag(distribution, nextMean) {
    const key = DISTRIBUTION_KEYS[distribution].meanX;

    setParameters((previous) => ({
      ...previous,
      [key]: clamp(nextMean, PARAMETER_LIMITS.mean.min, PARAMETER_LIMITS.mean.max),
    }));
  }

  function handle1DEdgeDrag(distribution, nextEdgeX) {
    const keys = DISTRIBUTION_KEYS[distribution];

    setParameters((previous) => {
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

    setParameters((previous) => ({
      ...previous,
      [keys.meanX]: clamp(nextCenterPoint.x, PARAMETER_LIMITS.mean.min, PARAMETER_LIMITS.mean.max),
      [keys.meanY]: clamp(nextCenterPoint.y, PARAMETER_LIMITS.mean.min, PARAMETER_LIMITS.mean.max),
    }));
  }

  function handle2DAxisDrag(distribution, axis, dragPoint) {
    const keys = DISTRIBUTION_KEYS[distribution];

    setParameters((previous) => {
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

  const is2D = analysisMode === '2d';
  let lede;
  let metricSections;
  let comparisonRows;
  let description;
  let methodNote;
  let plotPanels;

  if (!is2D) {
    const grid = createEvaluationGrid(parameters);
    const sampleA = generateGaussianSample(
      parameters.meanA,
      parameters.varianceA,
      parameters.sampleSize,
    );
    const sampleB = generateGaussianSample(
      parameters.meanB,
      parameters.varianceB,
      parameters.sampleSize,
    );
    const bandwidthA = silvermanBandwidth(sampleA);
    const bandwidthB = silvermanBandwidth(sampleB);
    const densityA = estimateDensity(sampleA, grid, bandwidthA);
    const densityB = estimateDensity(sampleB, grid, bandwidthB);
    const overlap = densityA.map((value, index) => Math.min(value, densityB[index]));
    const mixture = densityA.map((value, index) => 0.5 * (value + densityB[index]));
    const evaluationPoints = [...sampleA, ...sampleB];
    const probabilityA = normalizeDiscreteMass(
      evaluateDensityAtPoints(sampleA, evaluationPoints, bandwidthA),
    );
    const probabilityB = normalizeDiscreteMass(
      evaluateDensityAtPoints(sampleB, evaluationPoints, bandwidthB),
    );

    const jsd = jensenShannonDivergence(probabilityA, probabilityB);
    const overlapCoefficient = computeDiscreteOverlapCoefficient(probabilityA, probabilityB);
    const meanDifference = computeMeanDifferenceFromSamples(sampleA, sampleB);
    const cohensD = computeCohensDFromSamples(sampleA, sampleB);
    const euclideanDistance = computeEuclideanDistance1D(sampleA, sampleB);
    const mahalanobisDistance = computeMahalanobisDistance1D(sampleA, sampleB);
    const pillaiTrace = computePillaiTrace1D(sampleA, sampleB);
    const bhattacharyyaDistance = computeBhattacharyyaDistance1D(sampleA, sampleB);
    const bhattacharyyaAffinity = computeBhattacharyyaAffinity1D(sampleA, sampleB);

    lede =
      'Manipulate two phonological distributions and inspect how density overlap, Jensen-Shannon divergence, and classical comparison metrics shift together.';
    description = describeDivergence(jsd, overlapCoefficient);
    methodNote =
      "JSD and overlap follow phonJSD's pooled discrete-KDE logic. The classical comparison metrics use the 1D equivalents from the package's analysis scripts: Euclidean mean distance, overall-covariance Mahalanobis distance, univariate Pillai trace, and Bhattacharyya distance.";
    metricSections = [
      {
        title: 'Core metrics',
        metrics: [
          createMetric(
            'jsd',
            'Jensen-Shannon divergence',
            jsd,
            (value) => value.toFixed(3),
            'bits',
            'Measures how different the full category distributions are. Zero means the distributions are identical.',
            'Information theory; here it is computed with phonJSD-style pooled discrete KDE masses.',
          ),
          createMetric(
            'overlap',
            'Overlap coefficient',
            overlapCoefficient,
            (value) => value.toFixed(3),
            'shared mass',
            'Measures how much probability mass the two categories share. One means complete overlap.',
            'Distribution overlap literature; implemented here as sum(min(p, q)) on normalized pooled masses.',
          ),
          createMetric(
            'mean-diff',
            'Mean difference (B - A)',
            meanDifference,
            (value) => value.toFixed(2),
            'units',
            'Reports the raw shift between the two category centers on the 1D phonetic dimension.',
            'Descriptive statistics; computed directly from the two sample means.',
          ),
          createMetric(
            "cohens-d",
            "Cohen's d",
            cohensD,
            (value) => value.toFixed(2),
            'effect size',
            'Standardizes the mean difference by pooled within-category spread so separation is comparable across scales.',
            'Classical effect-size statistic from behavioral and experimental research.',
          ),
        ],
      },
      {
        title: 'Classical comparison',
        metrics: [
          createMetric(
            'euclidean',
            'Euclidean distance',
            euclideanDistance,
            (value) => value.toFixed(2),
            'mean separation',
            'Measures the absolute distance between category means on the raw measurement scale.',
            'Geometry; straight-line distance in the observed 1D space.',
          ),
          createMetric(
            'mahal',
            'Mahalanobis distance',
            mahalanobisDistance,
            (value) => value.toFixed(3),
            'overall covariance',
            'Scales mean separation by overall spread, so large diffuse categories count as less distinct than tight ones.',
            'Multivariate statistics and discriminant analysis; the 1D case reduces to pooled-variance standardization.',
          ),
          createMetric(
            'pillai',
            'Pillai trace',
            pillaiTrace,
            (value) => value.toFixed(3),
            '1D MANOVA analogue',
            'Summarizes how much of the total variance is attributable to category membership.',
            'MANOVA and ANOVA family; here expressed as the univariate trace analogue.',
          ),
          createMetric(
            'bhatt',
            'Bhattacharyya distance',
            bhattacharyyaDistance,
            (value) => value.toFixed(3),
            'normal approximation',
            'Combines mean separation and spread mismatch into a single approximation of distributional distinctness.',
            'Statistical classification and information geometry; implemented here with a Gaussian approximation.',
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
        note: 'phonJSD-compatible pooled discrete KDE',
        color: '#0b7285',
      },
      {
        key: 'sep-from-overlap',
        label: '1 - overlap coefficient',
        displayValue: `${(1 - overlapCoefficient).toFixed(3)}`,
        normalizedValue: 1 - overlapCoefficient,
        note: 'shared mass inverted so larger bars mean more separation',
        color: '#2a6955',
      },
      {
        key: 'pillai',
        label: 'Pillai trace',
        displayValue: pillaiTrace.toFixed(3),
        normalizedValue: pillaiTrace,
        note: 'univariate MANOVA equivalent used for 1D comparison',
        color: '#8a6b39',
      },
      {
        key: 'bhatt',
        label: 'Bhattacharyya distance',
        displayValue: bhattacharyyaDistance.toFixed(3),
        normalizedValue: 1 - bhattacharyyaAffinity,
        note: 'normal-approximation distance transformed by affinity complement',
        color: '#b0743f',
      },
      {
        key: 'cohens-d',
        label: "Cohen's d",
        displayValue: cohensD.toFixed(2),
        normalizedValue: compressPositiveMetric(Math.abs(cohensD)),
        note: 'standardized mean separation using pooled within-category spread',
        color: '#3c7a89',
      },
      {
        key: 'euclidean',
        label: 'Euclidean distance',
        displayValue: euclideanDistance.toFixed(2),
        normalizedValue: compressPositiveMetric(euclideanDistance),
        note: 'absolute distance between category means',
        color: '#c65d3a',
      },
      {
        key: 'mahal',
        label: 'Mahalanobis distance',
        displayValue: mahalanobisDistance.toFixed(3),
        normalizedValue: compressPositiveMetric(mahalanobisDistance),
        note: 'mean separation scaled by overall covariance, matching phonJSD comparisons',
        color: '#5b7f4a',
      },
    ];
    plotPanels = (
      <>
        <div className="panel">
          <div className="panel-header">
            <div>
              <h2>Category densities</h2>
              <p>
                Kernel density estimates for two phonological categories with shared overlap
                shading. Drag a center handle to move a category or an edge handle to change its
                spread.
              </p>
            </div>
            <div className="plot-legend">
              <span className="legend-chip legend-a">Distribution A</span>
              <span className="legend-chip legend-b">Distribution B</span>
              <span className="legend-chip legend-overlap">Overlap</span>
            </div>
          </div>
          <DensityPlot
            grid={grid}
            densityA={densityA}
            densityB={densityB}
            overlap={overlap}
            meanA={parameters.meanA}
            meanB={parameters.meanB}
            varianceA={parameters.varianceA}
            varianceB={parameters.varianceB}
            onDragMeanA={(value) => handle1DCenterDrag('A', value)}
            onDragMeanB={(value) => handle1DCenterDrag('B', value)}
            onDragVarianceA={(value) => handle1DEdgeDrag('A', value)}
            onDragVarianceB={(value) => handle1DEdgeDrag('B', value)}
          />
        </div>

        <div className="panel">
          <div className="panel-header">
            <div>
              <h2>Mixture distribution</h2>
              <p>
                The midpoint distribution M = 0.5 (P + Q), shown alongside the two component
                densities.
              </p>
            </div>
          </div>
          <MixturePlot
            grid={grid}
            mixture={mixture}
            densityA={densityA}
            densityB={densityB}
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
    const mixtureSummary = computeMixtureSummary2D(samplesA, samplesB);
    const evaluationPoints = [...samplesA, ...samplesB];
    const probabilityA = normalizeDiscreteMass(
      evaluateDensity2DAtPoints(samplesA, evaluationPoints),
    );
    const probabilityB = normalizeDiscreteMass(
      evaluateDensity2DAtPoints(samplesB, evaluationPoints),
    );

    const jsd = jensenShannonDivergence(probabilityA, probabilityB);
    const overlapCoefficient = computeDiscreteOverlapCoefficient(probabilityA, probabilityB);
    const euclideanDistance = computeEuclideanDistance2D(samplesA, samplesB);
    const mahalanobisDistance = computeMahalanobisDistance2D(samplesA, samplesB);
    const pillaiTrace = computePillaiTrace2D(samplesA, samplesB);
    const bhattacharyyaDistance = computeBhattacharyyaDistance2D(samplesA, samplesB);
    const bhattacharyyaAffinity = computeBhattacharyyaAffinity2D(samplesA, samplesB);
    const meanDifferenceX = meanB.x - meanA.x;
    const meanDifferenceY = meanB.y - meanA.y;

    lede =
      'Switch into a 2D vowel-space view to compare ellipse overlap, multivariate JSD, and classical acoustic separation metrics in a way that better matches vowel-category intuition.';
    description = describeDivergence(jsd, overlapCoefficient);
    methodNote =
      "The 2D metrics use pooled-point bivariate KDE for JSD and overlap, plus multivariate classical metrics aligned with phonJSD's comparison formulas. Ellipses show 95% covariance contours for each category.";
    metricSections = [
      {
        title: 'Core metrics',
        metrics: [
          createMetric(
            'jsd-2d',
            'Jensen-Shannon divergence',
            jsd,
            (value) => value.toFixed(3),
            'bits',
            'Measures how different the full 2D category distributions are across vowel space. Zero means identical distributions.',
            'Information theory; here it is computed from pooled-point bivariate KDE masses in a phonJSD-compatible style.',
          ),
          createMetric(
            'overlap-2d',
            'Overlap coefficient',
            overlapCoefficient,
            (value) => value.toFixed(3),
            'shared mass',
            'Measures how much 2D probability mass the categories share in the vowel space.',
            'Distribution overlap literature; implemented here as shared normalized mass on pooled evaluation points.',
          ),
          createMetric(
            'euclidean-2d',
            '2D centroid distance',
            euclideanDistance,
            (value) => value.toFixed(2),
            'Euclidean',
            'Measures the straight-line distance between the two vowel centroids.',
            'Geometry; Euclidean distance between the two 2D means.',
          ),
          createMetric(
            'mahal-2d',
            'Mahalanobis distance',
            mahalanobisDistance,
            (value) => value.toFixed(3),
            'pooled 2x2 covariance',
            'Measures centroid separation after accounting for ellipse size, orientation, and correlation structure.',
            'Multivariate statistics and discriminant analysis using pooled 2x2 covariance.',
          ),
        ],
      },
      {
        title: 'Vowel-space comparison',
        metrics: [
          createMetric(
            'pillai-2d',
            'Pillai trace',
            pillaiTrace,
            (value) => value.toFixed(3),
            '2D MANOVA trace',
            'Summarizes how much multivariate variance in the vowel space is explained by category membership.',
            'MANOVA literature; computed from between- and within-category scatter matrices.',
          ),
          createMetric(
            'bhatt-2d',
            'Bhattacharyya distance',
            bhattacharyyaDistance,
            (value) => value.toFixed(3),
            'normal approximation',
            'Approximates distributional separation using both centroid differences and covariance mismatch.',
            'Statistical classification and information geometry under a Gaussian approximation.',
          ),
          createMetric(
            'f2-shift',
            'F2-like centroid shift',
            meanDifferenceX,
            (value) => value.toFixed(2),
            'B - A',
            'Reports the raw horizontal shift between category centroids in the vowel space.',
            'Descriptive acoustic summary from the mean F2-like coordinates.',
          ),
          createMetric(
            'f1-shift',
            'F1-like centroid shift',
            meanDifferenceY,
            (value) => value.toFixed(2),
            'B - A',
            'Reports the raw vertical shift between category centroids in the vowel space.',
            'Descriptive acoustic summary from the mean F1-like coordinates.',
          ),
        ],
      },
    ];
    comparisonRows = [
      {
        key: 'jsd-2d-compare',
        label: 'Jensen-Shannon divergence',
        displayValue: `${jsd.toFixed(3)} bits`,
        normalizedValue: jsd,
        note: 'bivariate KDE on pooled evaluation points',
        color: '#0b7285',
      },
      {
        key: 'overlap-2d-compare',
        label: '1 - overlap coefficient',
        displayValue: `${(1 - overlapCoefficient).toFixed(3)}`,
        normalizedValue: 1 - overlapCoefficient,
        note: 'shared mass inverted so larger bars mean more multivariate separation',
        color: '#2a6955',
      },
      {
        key: 'pillai-2d-compare',
        label: 'Pillai trace',
        displayValue: pillaiTrace.toFixed(3),
        normalizedValue: pillaiTrace,
        note: 'multivariate trace derived from between and within scatter matrices',
        color: '#8a6b39',
      },
      {
        key: 'bhatt-2d-compare',
        label: 'Bhattacharyya distance',
        displayValue: bhattacharyyaDistance.toFixed(3),
        normalizedValue: 1 - bhattacharyyaAffinity,
        note: 'distance mapped through affinity complement for visual comparison',
        color: '#b0743f',
      },
      {
        key: 'euclidean-2d-compare',
        label: '2D Euclidean distance',
        displayValue: euclideanDistance.toFixed(2),
        normalizedValue: compressPositiveMetric(euclideanDistance),
        note: 'straight-line distance between category centroids',
        color: '#c65d3a',
      },
      {
        key: 'mahal-2d-compare',
        label: 'Mahalanobis distance',
        displayValue: mahalanobisDistance.toFixed(3),
        normalizedValue: compressPositiveMetric(mahalanobisDistance),
        note: 'centroid distance scaled by pooled 2x2 covariance structure',
        color: '#5b7f4a',
      },
    ];
    plotPanels = (
      <>
        <div className="panel">
          <div className="panel-header">
            <div>
              <h2>Vowel-space ellipses</h2>
              <p>
                Deterministic bivariate tokens with 95% covariance ellipses and centroid markers.
                Drag a centroid to move the category or drag an ellipse-edge handle to reshape it.
              </p>
            </div>
            <div className="plot-legend">
              <span className="legend-chip legend-a">Distribution A</span>
              <span className="legend-chip legend-b">Distribution B</span>
              <span className="legend-chip legend-ellipse">95% ellipse</span>
            </div>
          </div>
          <EllipsePlot
            samplesA={samplesA}
            samplesB={samplesB}
            meanA={meanA}
            meanB={meanB}
            covarianceA={covarianceA}
            covarianceB={covarianceB}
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
              <h2>Mixture ellipse</h2>
              <p>
                The combined vowel-space summary for M = 0.5 (P + Q), shown with the two source
                ellipses as references.
              </p>
            </div>
            <div className="plot-legend">
              <span className="legend-chip legend-mix">Mixture M</span>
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

  return (
    <div className="app-shell">
      <header className="hero panel">
        <div className="hero-copy">
          <p className="eyebrow">Interactive Visualization of Phonological Category Divergence</p>
          <h1>PhonJSD</h1>
          <p className="lede">{lede}</p>
        </div>

        <div className="formula-card">
          <p className="formula-label">Jensen-Shannon divergence</p>
          <p className="formula-text">JSD(P || Q) = 0.5 KL(P || M) + 0.5 KL(Q || M)</p>
          <p className="formula-note">with M = 0.5 (P + Q)</p>
        </div>
      </header>

      <main className="dashboard">
        <aside className="sidebar">
          <ControlPanel
            mode={analysisMode}
            parameters={parameters}
            defaultParameters={DEFAULT_PARAMETERS}
            onChange={setParameters}
            onModeChange={setAnalysisMode}
          />
          <MetricsPanel
            sections={metricSections}
            description={description}
            methodNote={methodNote}
          />
        </aside>

        <section className="plots">
          {plotPanels}
          <ComparisonPanel rows={comparisonRows} />
        </section>
      </main>
    </div>
  );
}
