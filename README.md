# PhonJSD

PhonJSD is a browser-based teaching and research demo for exploring how Jensen-Shannon divergence changes as phonological category distributions shift in location, spread, and covariance. The app now supports both a 1D density view and a 2D vowel-space view with covariance ellipses, and reports live summary metrics including Jensen-Shannon divergence, overlap coefficient, Cohen's d, Euclidean distance, Mahalanobis distance, Pillai trace, and Bhattacharyya distance.

This first web build is aligned with the local `phonJSD` R package's core metric semantics:

- JSD is reported in bits.
- KDEs are estimated separately for each category.
- Metric calculations are evaluated on pooled category points, then normalized to discrete probability masses.
- Overlap is computed as shared mass (`sum(min(p, q))`), matching the package's overlap definition.
- The 2D mode uses covariance ellipses and bivariate pooled-point KDE so vowel-like category overlap can be inspected in acoustic space.

Because this is a browser-only teaching demo, bandwidth selection is implemented with deterministic browser-side approximations rather than the package's `ks::Hpi` / `Hscv` / `Hpi.diag` multivariate estimators. The metric scale and pooled-mass logic are matched; exact numeric parity with the R package is not the goal of this interface.

The comparison metrics are implemented as 1D counterparts to the package's classical comparison scripts:

- Euclidean distance: absolute separation between category means
- Mahalanobis distance: mean separation scaled by overall covariance of pooled observations
- Pillai trace: univariate MANOVA / ANOVA-equivalent trace
- Bhattacharyya distance: normal-approximation distance with variance-sensitive penalty

In 2D mode, the browser app extends those ideas to multivariate vowel-space comparisons using:

- deterministic bivariate Gaussian samples
- 95% covariance ellipses for each category and their mixture
- bivariate KDE on pooled evaluation points for JSD and overlap
- multivariate Euclidean, Mahalanobis, Pillai, and Bhattacharyya metrics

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
