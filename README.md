# Category Overlap Simulator

Category Overlap Simulator is a browser-based teaching and research demo for exploring how modeled category distributions differ as their means, variances, covariance structure, and prevalences change. The app includes a 1D cue-space view and a 2D cue-space view, keeps the existing Jensen-Shannon divergence calculation, and adds overlap and Bayes-optimal classification summaries under explicit model assumptions.

This first web build is aligned with the local `phonJSD` R package's core metric semantics:

- JSD is reported in bits.
- KDEs are estimated separately for each category.
- Metric calculations are evaluated on pooled category points, then normalized to discrete probability masses.
- The app treats JSD as an information-theoretic summary of modeled distributional dissimilarity, not as a universal measure of phonological contrast strength.
- The interface also reports modeled overlap and Bayes-optimal accuracy/error under the current two-category simulator and category prevalences.

Because this is a browser-only teaching demo, bandwidth selection is implemented with deterministic browser-side approximations rather than the package's `ks::Hpi` / `Hscv` / `Hpi.diag` multivariate estimators. The metric scale and pooled-mass logic are matched; exact numeric parity with the R package is not the goal of this interface.

The interface currently includes:

- explicit category prevalence controls
- conservative presets such as higher overlap, lower overlap, unequal variance, and imbalanced priors
- prevalence-weighted density displays and optional simulated-token overlays
- CSV export for simulated samples and PNG/SVG export for the main figure
- an assumptions and limitations panel that makes the simulator's simplifications explicit

## Run locally

```bash
npm install
npm run dev
```

Then open the local Vite URL shown in the terminal.

## Build for static hosting

```bash
npm run build
```

This generates a static `dist/` directory that runs entirely in the browser with no backend.

## Deploy to GitHub Pages

Because `vite.config.js` uses a relative `base` path, the built app can be published directly to GitHub Pages.

1. Run `npm run build`.
2. Publish the contents of `dist/` with GitHub Pages.
3. If you use GitHub Actions for Pages, upload `dist/` as the Pages artifact.
4. If you use a `gh-pages` branch workflow, push the `dist/` contents to that branch.
