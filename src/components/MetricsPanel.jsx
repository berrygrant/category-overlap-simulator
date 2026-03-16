import { useEffect, useState } from 'react';

function formatMetric(metric, value) {
  if (!Number.isFinite(value)) {
    return '—';
  }

  return metric.formatter(value);
}

function firstMetricInSections(sections) {
  return sections[0]?.metrics[0] ?? null;
}

function findMetricByKey(sections, key) {
  for (const section of sections) {
    for (const metric of section.metrics) {
      if (metric.key === key) {
        return metric;
      }
    }
  }

  return null;
}

export default function MetricsPanel({ sections, description, methodNote }) {
  const firstMetric = firstMetricInSections(sections);
  const [activeMetricKey, setActiveMetricKey] = useState(firstMetric?.key ?? null);

  useEffect(() => {
    if (!firstMetric) {
      setActiveMetricKey(null);
      return;
    }

    if (!findMetricByKey(sections, activeMetricKey)) {
      setActiveMetricKey(firstMetric.key);
    }
  }, [activeMetricKey, firstMetric, sections]);

  const activeMetric = findMetricByKey(sections, activeMetricKey) ?? firstMetric;

  return (
    <section className="panel metrics-panel">
      <div className="panel-header">
        <div>
          <h2>Metrics</h2>
          <p>
            Information-theoretic and classical comparison metrics update continuously as the two
            distributions move or spread apart.
          </p>
        </div>
      </div>

      <div className="metric-sections">
        {sections.map((section) => (
          <div className="metric-section" key={section.title}>
            <p className="metric-section-title">{section.title}</p>
            <div className="metrics-grid">
              {section.metrics.map((metric) => (
                <button
                  type="button"
                  className={`metric-card metric-card-button${
                    activeMetric?.key === metric.key ? ' metric-card-active' : ''
                  }`}
                  key={metric.key}
                  onClick={() => setActiveMetricKey(metric.key)}
                  aria-pressed={activeMetric?.key === metric.key}
                >
                  <p className="metric-label">{metric.label}</p>
                  <p className="metric-value">{formatMetric(metric, metric.value)}</p>
                  <p className="metric-suffix">{metric.suffix}</p>
                </button>
              ))}
            </div>
          </div>
        ))}
      </div>

      {activeMetric ? (
        <div className="metric-explainer">
          <div className="metric-explainer-header">
            <p className="metric-explainer-kicker">Metric guide</p>
            <p className="metric-explainer-title">{activeMetric.label}</p>
            <p className="metric-explainer-suffix">{activeMetric.suffix}</p>
          </div>
          <p className="metric-explainer-body">{activeMetric.description}</p>
          <p className="metric-explainer-origin">
            <span className="metric-explainer-origin-label">From:</span> {activeMetric.origin}
          </p>
        </div>
      ) : null}

      <p className="metric-description">{description}</p>
      <p className="panel-footnote">{methodNote}</p>
    </section>
  );
}
