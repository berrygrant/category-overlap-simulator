const CONTROL_GROUPS = {
  '1d': [
    {
      title: 'Distribution parameters',
      controls: [
        {
          key: 'meanA',
          label: 'Mean of distribution A',
          min: -4,
          max: 4,
          step: 0.05,
        },
        {
          key: 'meanB',
          label: 'Mean of distribution B',
          min: -4,
          max: 4,
          step: 0.05,
        },
        {
          key: 'varianceA',
          label: 'Variance of A',
          min: 0.2,
          max: 4,
          step: 0.05,
        },
        {
          key: 'varianceB',
          label: 'Variance of B',
          min: 0.2,
          max: 4,
          step: 0.05,
        },
        {
          key: 'sampleSize',
          label: 'Sample size',
          min: 60,
          max: 500,
          step: 10,
        },
      ],
    },
  ],
  '2d': [
    {
      title: 'F2-like axis',
      controls: [
        {
          key: 'meanA',
          label: 'F2-like mean of A',
          min: -4,
          max: 4,
          step: 0.05,
        },
        {
          key: 'meanB',
          label: 'F2-like mean of B',
          min: -4,
          max: 4,
          step: 0.05,
        },
        {
          key: 'varianceA',
          label: 'F2-like variance of A',
          min: 0.2,
          max: 4,
          step: 0.05,
        },
        {
          key: 'varianceB',
          label: 'F2-like variance of B',
          min: 0.2,
          max: 4,
          step: 0.05,
        },
      ],
    },
    {
      title: 'F1-like axis',
      controls: [
        {
          key: 'meanAY',
          label: 'F1-like mean of A',
          min: -4,
          max: 4,
          step: 0.05,
        },
        {
          key: 'meanBY',
          label: 'F1-like mean of B',
          min: -4,
          max: 4,
          step: 0.05,
        },
        {
          key: 'varianceAY',
          label: 'F1-like variance of A',
          min: 0.2,
          max: 4,
          step: 0.05,
        },
        {
          key: 'varianceBY',
          label: 'F1-like variance of B',
          min: 0.2,
          max: 4,
          step: 0.05,
        },
      ],
    },
    {
      title: 'Ellipse shape',
      controls: [
        {
          key: 'correlationA',
          label: 'Correlation of A',
          min: -0.85,
          max: 0.85,
          step: 0.01,
        },
        {
          key: 'correlationB',
          label: 'Correlation of B',
          min: -0.85,
          max: 0.85,
          step: 0.01,
        },
        {
          key: 'sampleSize',
          label: 'Sample size',
          min: 80,
          max: 500,
          step: 10,
        },
      ],
    },
  ],
};

function formatValue(value, step) {
  if (step >= 1) {
    return `${Math.round(value)}`;
  }

  if (step >= 0.1) {
    return value.toFixed(1);
  }

  return value.toFixed(2);
}

export default function ControlPanel({
  mode,
  parameters,
  defaultParameters,
  onChange,
  onModeChange,
}) {
  function handleSliderChange(key, nextValue) {
    onChange((previous) => ({
      ...previous,
      [key]: nextValue,
    }));
  }

  function handleReset() {
    onChange(defaultParameters);
  }

  return (
    <section className="panel controls-panel">
      <div className="panel-header">
        <div>
          <h2>Controls</h2>
          <p>Move the parameters to change the distributions and update every metric in real time.</p>
        </div>
        <button className="reset-button" type="button" onClick={handleReset}>
          Reset
        </button>
      </div>

      <div className="mode-toggle" role="tablist" aria-label="Analysis mode">
        <button
          className={`mode-button ${mode === '1d' ? 'active' : ''}`}
          type="button"
          onClick={() => onModeChange('1d')}
        >
          1D density
        </button>
        <button
          className={`mode-button ${mode === '2d' ? 'active' : ''}`}
          type="button"
          onClick={() => onModeChange('2d')}
        >
          2D vowel space
        </button>
      </div>

      <div className="control-groups">
        {CONTROL_GROUPS[mode].map((group) => (
          <section className="control-group" key={group.title}>
            <p className="control-group-title">{group.title}</p>
            <div className="control-stack">
              {group.controls.map((control) => (
                <label className="control-row" key={control.key}>
                  <div className="control-label-row">
                    <span>{control.label}</span>
                    <span className="control-value">
                      {formatValue(parameters[control.key], control.step)}
                    </span>
                  </div>
                  <input
                    type="range"
                    min={control.min}
                    max={control.max}
                    step={control.step}
                    value={parameters[control.key]}
                    onChange={(event) =>
                      handleSliderChange(control.key, Number.parseFloat(event.target.value))
                    }
                  />
                </label>
              ))}
            </div>
          </section>
        ))}
      </div>

      <p className="panel-footnote">
        {mode === '1d'
          ? 'Sample size controls how many deterministic Gaussian observations feed the kernel density estimate for each curve. In phonJSD terms, this acts like the token count per category.'
          : 'In 2D mode, sample size controls the deterministic bivariate observations used for multivariate KDE metrics and the vowel-space covariance ellipses.'}
      </p>
    </section>
  );
}
