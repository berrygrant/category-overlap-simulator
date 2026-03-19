function clampBarWidth(value) {
  if (value <= 0) {
    return '0%';
  }

  return `${Math.max(6, value * 100)}%`;
}

export default function ComparisonPanel({ rows }) {
  return (
    <section className="panel comparison-panel">
      <div className="panel-header">
        <div>
          <h2>Current simulation state</h2>
          <p>
            Relative bar view of several summaries for the same modeled category distributions.
          </p>
        </div>
      </div>

      <div className="comparison-stack">
        {rows.map((row) => (
          <article className="comparison-row" key={row.key}>
            <div className="comparison-header-row">
              <div>
                <p className="comparison-label">{row.label}</p>
                <p className="comparison-note">{row.note}</p>
              </div>
              <p className="comparison-value">{row.displayValue}</p>
            </div>

            <div className="comparison-track" aria-hidden="true">
              <div
                className="comparison-fill"
                style={{
                  width: clampBarWidth(row.normalizedValue),
                  background: row.color,
                }}
              />
            </div>
          </article>
        ))}
      </div>

      <p className="panel-footnote">
        The bars use monotonic rescaling so unlike summaries can be compared within the current
        view. They preserve ordering, not shared units. Bayes-optimal accuracy also depends on
        the current category prevalences.
      </p>
    </section>
  );
}
