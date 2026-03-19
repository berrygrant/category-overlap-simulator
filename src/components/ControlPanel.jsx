const PRIOR_LIMITS = {
  min: 0.02,
  max: 0.98,
  step: 0.01,
};

const CONTROL_GROUPS = {
  '1d': [
    {
      title: 'Category A',
      controls: [
        {
          key: 'meanA',
          label: 'Mean',
          min: -4,
          max: 4,
          step: 0.05,
        },
        {
          key: 'varianceA',
          label: 'Variance',
          min: 0.2,
          max: 4,
          step: 0.05,
        },
        {
          key: 'priorA',
          label: 'Category prevalence',
          min: PRIOR_LIMITS.min,
          max: PRIOR_LIMITS.max,
          step: PRIOR_LIMITS.step,
          format: 'percent',
        },
      ],
    },
    {
      title: 'Category B',
      controls: [
        {
          key: 'meanB',
          label: 'Mean',
          min: -4,
          max: 4,
          step: 0.05,
        },
        {
          key: 'varianceB',
          label: 'Variance',
          min: 0.2,
          max: 4,
          step: 0.05,
        },
        {
          key: 'priorB',
          label: 'Category prevalence',
          min: PRIOR_LIMITS.min,
          max: PRIOR_LIMITS.max,
          step: PRIOR_LIMITS.step,
          format: 'percent',
        },
      ],
    },
    {
      title: 'Simulation',
      controls: [
        {
          key: 'sampleSize',
          label: 'KDE / simulated token count',
          min: 60,
          max: 500,
          step: 10,
        },
      ],
    },
  ],
  '2d': [
    {
      title: 'Category A',
      controls: [
        {
          key: 'meanA',
          label: 'Cue 1 mean',
          min: -4,
          max: 4,
          step: 0.05,
        },
        {
          key: 'meanAY',
          label: 'Cue 2 mean',
          min: -4,
          max: 4,
          step: 0.05,
        },
        {
          key: 'varianceA',
          label: 'Cue 1 variance',
          min: 0.2,
          max: 4,
          step: 0.05,
        },
        {
          key: 'varianceAY',
          label: 'Cue 2 variance',
          min: 0.2,
          max: 4,
          step: 0.05,
        },
        {
          key: 'correlationA',
          label: 'Cue correlation',
          min: -0.85,
          max: 0.85,
          step: 0.01,
        },
        {
          key: 'priorA',
          label: 'Category prevalence',
          min: PRIOR_LIMITS.min,
          max: PRIOR_LIMITS.max,
          step: PRIOR_LIMITS.step,
          format: 'percent',
        },
      ],
    },
    {
      title: 'Category B',
      controls: [
        {
          key: 'meanB',
          label: 'Cue 1 mean',
          min: -4,
          max: 4,
          step: 0.05,
        },
        {
          key: 'meanBY',
          label: 'Cue 2 mean',
          min: -4,
          max: 4,
          step: 0.05,
        },
        {
          key: 'varianceB',
          label: 'Cue 1 variance',
          min: 0.2,
          max: 4,
          step: 0.05,
        },
        {
          key: 'varianceBY',
          label: 'Cue 2 variance',
          min: 0.2,
          max: 4,
          step: 0.05,
        },
        {
          key: 'correlationB',
          label: 'Cue correlation',
          min: -0.85,
          max: 0.85,
          step: 0.01,
        },
        {
          key: 'priorB',
          label: 'Category prevalence',
          min: PRIOR_LIMITS.min,
          max: PRIOR_LIMITS.max,
          step: PRIOR_LIMITS.step,
          format: 'percent',
        },
      ],
    },
    {
      title: 'Simulation',
      controls: [
        {
          key: 'sampleSize',
          label: 'KDE / simulated token count',
          min: 80,
          max: 500,
          step: 10,
        },
      ],
    },
  ],
};

function formatValue(value, step, format) {
  if (format === 'percent') {
    return `${(value * 100).toFixed(0)}%`;
  }

  if (step >= 1) {
    return `${Math.round(value)}`;
  }

  if (step >= 0.1) {
    return value.toFixed(1);
  }

  return value.toFixed(2);
}

function controlValue(parameters, key) {
  if (key === 'priorB') {
    return 1 - parameters.priorA;
  }

  return parameters[key];
}

export default function ControlPanel({
  mode,
  parameters,
  defaultParameters,
  presets,
  showSimulatedTokens,
  onApplyPreset,
  onChange,
  onExportCsv,
  onModeChange,
  onToggleSimulatedTokens,
}) {
  function handleSliderChange(key, nextValue) {
    if (key === 'priorA') {
      onChange((previous) => ({
        ...previous,
        priorA: nextValue,
      }));
      return;
    }

    if (key === 'priorB') {
      onChange((previous) => ({
        ...previous,
        priorA: 1 - nextValue,
      }));
      return;
    }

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
          <p>
            Change means, variances, and category prevalences, then inspect how JSD, overlap,
            and Bayes-optimal classification shift under the current simulator assumptions.
          </p>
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
          1D cue space
        </button>
        <button
          className={`mode-button ${mode === '2d' ? 'active' : ''}`}
          type="button"
          onClick={() => onModeChange('2d')}
        >
          2D cue space
        </button>
      </div>

      <div className="preset-stack">
        <p className="control-group-title">Presets</p>
        <div className="preset-grid">
          {presets.map((preset) => (
            <button
              key={preset.key}
              className="preset-button"
              type="button"
              onClick={() => onApplyPreset(preset)}
            >
              {preset.label}
            </button>
          ))}
        </div>
      </div>

      <div className="control-groups">
        {CONTROL_GROUPS[mode].map((group) => (
          <section className="control-group" key={group.title}>
            <p className="control-group-title">{group.title}</p>
            <div className="control-stack">
              {group.controls.map((control) => {
                const value = controlValue(parameters, control.key);

                return (
                  <label className="control-row" key={control.key}>
                    <div className="control-label-row">
                      <span>{control.label}</span>
                      <span className="control-value">
                        {formatValue(value, control.step, control.format)}
                      </span>
                    </div>
                    <input
                      type="range"
                      min={control.min}
                      max={control.max}
                      step={control.step}
                      value={value}
                      onChange={(event) =>
                        handleSliderChange(control.key, Number.parseFloat(event.target.value))
                      }
                    />
                  </label>
                );
              })}
            </div>
          </section>
        ))}
      </div>

      <div className="control-actions">
        <button className="secondary-button" type="button" onClick={onToggleSimulatedTokens}>
          {showSimulatedTokens ? 'Hide simulated tokens' : 'Show simulated tokens'}
        </button>
        <button className="secondary-button" type="button" onClick={onExportCsv}>
          Export samples CSV
        </button>
      </div>

      <p className="panel-footnote">
        Sample size sets the deterministic KDE support points per category and the total number
        of simulated tokens used for the optional overlay and CSV export.
      </p>
    </section>
  );
}
