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
  covarianceMatrix2D,
  createEvaluationGrid,
  generateBivariateGaussianSample,
  generateGaussianSample,
  meanPoint2D,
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

function createMetric(key, label, value, formatter, suffix) {
  return {
    key,
    label,
    value,
    formatter,
    suffix,
  };
}

export default function App() {
  const [analysisMode, setAnalysisMode] = useState('1d');
  const [parameters, setParameters] = useState(DEFAULT_PARAMETERS);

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
          createMetric('jsd', 'Jensen-Shannon divergence', jsd, (value) => value.toFixed(3), 'bits'),
          createMetric(
            'overlap',
            'Overlap coefficient',
            overlapCoefficient,
            (value) => value.toFixed(3),
            'shared mass',
          ),
          createMetric(
            'mean-diff',
            'Mean difference (B - A)',
            meanDifference,
            (value) => value.toFixed(2),
            'units',
          ),
          createMetric("cohens-d", "Cohen's d", cohensD, (value) => value.toFixed(2), 'effect size'),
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
          ),
          createMetric(
            'mahal',
            'Mahalanobis distance',
            mahalanobisDistance,
            (value) => value.toFixed(3),
            'overall covariance',
          ),
          createMetric(
            'pillai',
            'Pillai trace',
            pillaiTrace,
            (value) => value.toFixed(3),
            '1D MANOVA analogue',
          ),
          createMetric(
            'bhatt',
            'Bhattacharyya distance',
            bhattacharyyaDistance,
            (value) => value.toFixed(3),
            'normal approximation',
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
              <p>Kernel density estimates for two phonological categories with shared overlap shading.</p>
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
    const meanA = meanPoint2D(samplesA);
    const meanB = meanPoint2D(samplesB);
    const covarianceA = covarianceMatrix2D(samplesA);
    const covarianceB = covarianceMatrix2D(samplesB);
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
          createMetric('jsd-2d', 'Jensen-Shannon divergence', jsd, (value) => value.toFixed(3), 'bits'),
          createMetric(
            'overlap-2d',
            'Overlap coefficient',
            overlapCoefficient,
            (value) => value.toFixed(3),
            'shared mass',
          ),
          createMetric(
            'euclidean-2d',
            '2D centroid distance',
            euclideanDistance,
            (value) => value.toFixed(2),
            'Euclidean',
          ),
          createMetric(
            'mahal-2d',
            'Mahalanobis distance',
            mahalanobisDistance,
            (value) => value.toFixed(3),
            'pooled 2x2 covariance',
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
          ),
          createMetric(
            'bhatt-2d',
            'Bhattacharyya distance',
            bhattacharyyaDistance,
            (value) => value.toFixed(3),
            'normal approximation',
          ),
          createMetric(
            'f2-shift',
            'F2-like centroid shift',
            meanDifferenceX,
            (value) => value.toFixed(2),
            'B - A',
          ),
          createMetric(
            'f1-shift',
            'F1-like centroid shift',
            meanDifferenceY,
            (value) => value.toFixed(2),
            'B - A',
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
              <p>Deterministic bivariate tokens with 95% covariance ellipses and centroid markers.</p>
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
