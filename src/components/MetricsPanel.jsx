function formatMetric(metric, value) {
  if (!Number.isFinite(value)) {
    return '—';
  }

  return metric.formatter(value);
}

export default function MetricsPanel({ sections, description, methodNote }) {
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
                <article className="metric-card" key={metric.key}>
                  <p className="metric-label">{metric.label}</p>
                  <p className="metric-value">{formatMetric(metric, metric.value)}</p>
                  <p className="metric-suffix">{metric.suffix}</p>
                </article>
              ))}
            </div>
          </div>
        ))}
      </div>

      <p className="metric-description">{description}</p>
      <p className="panel-footnote">{methodNote}</p>
    </section>
  );
}
