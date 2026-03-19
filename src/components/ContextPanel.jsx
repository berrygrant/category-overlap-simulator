export default function ContextPanel() {
  return (
    <section className="panel context-panel">
      <div className="panel-header">
        <div>
          <h2>Interpretation guide</h2>
          <p>
            Treat the summaries below as statements about this simulator and its current
            assumptions.
          </p>
        </div>
      </div>

      <div className="context-section">
        <h3>What changes when I move the sliders?</h3>
        <ul className="context-list">
          <li>Increasing mean separation generally reduces overlap when variance is held fixed.</li>
          <li>Increasing variance generally increases overlap when means are held fixed.</li>
          <li>Changing category prevalence shifts the Bayes-optimal decision boundary.</li>
          <li>Greater modeled overlap generally lowers Bayes-optimal accuracy.</li>
        </ul>
      </div>

      <details className="context-disclosure">
        <summary>Assumptions</summary>
        <p>
          The current simulator assumes two modeled category distributions. The displayed
          Bayes-optimal accuracy depends on those assumptions and on the prevalence controls.
          Human listeners may use multiple cues, priors, and adaptive decision processes that
          are not captured by this toy model.
        </p>
      </details>

      <div className="context-section">
        <h3>Conceptual basis</h3>
        <ul className="context-list">
          <li>
            Jensen-Shannon divergence is an information-theoretic, symmetric, finite measure of
            dissimilarity between probability distributions (Lin, 1991).
          </li>
          <li>
            Bayes-optimal classification summarizes the best achievable accuracy under the
            current model assumptions and prevalences, not observed human performance.
          </li>
        </ul>
      </div>

      <div className="context-section">
        <h3>Model limitations</h3>
        <ul className="context-list">
          <li>Speech categories are often overlapping, multidimensional, and context-sensitive.</li>
          <li>
            Listeners can adapt to talkers and contexts and may combine multiple cues in ways
            this static two-category simulator does not represent.
          </li>
        </ul>
      </div>

      <p className="panel-footnote">
        The one-dimensional view can stand in for VOT, F1, a spectral cue value, or another
        acoustic cue, but it remains a simplification.
      </p>
    </section>
  );
}
