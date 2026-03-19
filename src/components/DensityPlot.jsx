import { forwardRef, useEffect, useRef } from 'react';
import * as d3 from 'd3';

const WIDTH = 760;
const HEIGHT = 360;
const MARGIN = {
  top: 20,
  right: 24,
  bottom: 44,
  left: 58,
};

function styleAxis(axisGroup) {
  axisGroup.selectAll('.domain').attr('stroke', '#b6c4c3');
  axisGroup.selectAll('.tick line').attr('stroke', '#d4dfde');
  axisGroup
    .selectAll('text')
    .attr('fill', '#5b6b69')
    .attr('font-size', 12)
    .attr('font-family', '"IBM Plex Sans", "Avenir Next", "Segoe UI", sans-serif');
}

function nearestDensityValue(grid, density, xValue) {
  let bestIndex = 0;
  let smallestDistance = Infinity;

  for (let index = 0; index < grid.length; index += 1) {
    const distance = Math.abs(grid[index] - xValue);

    if (distance < smallestDistance) {
      smallestDistance = distance;
      bestIndex = index;
    }
  }

  return density[bestIndex] ?? 0;
}

function clampValue(value, minimum, maximum) {
  return Math.min(Math.max(value, minimum), maximum);
}

function subsampleTokens(tokens, maxCount = 140) {
  if (tokens.length <= maxCount) {
    return tokens;
  }

  const step = Math.ceil(tokens.length / maxCount);
  return tokens.filter((_, index) => index % step === 0);
}

const DensityPlot = forwardRef(function DensityPlot(
  {
    grid,
    densityA,
    densityB,
    overlap,
    decisionBoundaries,
    meanA,
    meanB,
    varianceA,
    varianceB,
    simulatedTokens,
    showSimulatedTokens,
    onDragMeanA,
    onDragMeanB,
    onDragVarianceA,
    onDragVarianceB,
  },
  ref,
) {
  const localRef = useRef(null);

  useEffect(() => {
    const svg = d3.select(localRef.current);
    const plottingWidth = WIDTH - MARGIN.left - MARGIN.right;
    const plottingHeight = HEIGHT - MARGIN.top - MARGIN.bottom;

    const xScale = d3
      .scaleLinear()
      .domain(d3.extent(grid))
      .range([MARGIN.left, MARGIN.left + plottingWidth]);
    const [domainMin = -1, domainMax = 1] = xScale.domain();

    const maxY = d3.max([...densityA, ...densityB]) ?? 1;
    const yScale = d3
      .scaleLinear()
      .domain([0, Math.max(maxY * 1.22, 0.2)])
      .nice()
      .range([MARGIN.top + plottingHeight, MARGIN.top]);

    const seriesA = grid.map((xValue, index) => ({
      x: xValue,
      y: densityA[index],
    }));
    const seriesB = grid.map((xValue, index) => ({
      x: xValue,
      y: densityB[index],
    }));
    const overlapSeries = grid.map((xValue, index) => ({
      x: xValue,
      y: overlap[index],
    }));
    const handleSeries = [
      {
        key: 'mean-a',
        x: meanA,
        y: nearestDensityValue(grid, densityA, meanA),
        color: '#0b7285',
        kind: 'center',
        cursor: 'grab',
        onDrag: onDragMeanA,
      },
      {
        key: 'edge-a',
        x: meanA + Math.sqrt(varianceA),
        y: nearestDensityValue(grid, densityA, meanA + Math.sqrt(varianceA)),
        color: '#0b7285',
        kind: 'edge',
        cursor: 'ew-resize',
        onDrag: onDragVarianceA,
        anchor: meanA,
      },
      {
        key: 'mean-b',
        x: meanB,
        y: nearestDensityValue(grid, densityB, meanB),
        color: '#c65d3a',
        kind: 'center',
        cursor: 'grab',
        onDrag: onDragMeanB,
      },
      {
        key: 'edge-b',
        x: meanB + Math.sqrt(varianceB),
        y: nearestDensityValue(grid, densityB, meanB + Math.sqrt(varianceB)),
        color: '#c65d3a',
        kind: 'edge',
        cursor: 'ew-resize',
        onDrag: onDragVarianceB,
        anchor: meanB,
      },
    ];
    const plottedTokens = subsampleTokens(simulatedTokens)
      .slice()
      .sort((left, right) => left.x - right.x);
    const sourceCounts = { A: 0, B: 0 };
    const tokenDisplayData = plottedTokens.map((token) => {
      sourceCounts[token.source] += 1;

      return {
        ...token,
        rowIndex: token.source === 'A' ? 0 : 1,
        sourceIndex: sourceCounts[token.source] - 1,
      };
    });

    const root = svg.selectAll('.density-root').data([null]).join('g').attr('class', 'density-root');
    root.selectAll('*').interrupt();
    const transition = d3.transition().duration(180).ease(d3.easeCubicOut);

    root
      .selectAll('.plot-backdrop')
      .data([null])
      .join('rect')
      .attr('class', 'plot-backdrop')
      .attr('x', 0)
      .attr('y', 0)
      .attr('width', WIDTH)
      .attr('height', HEIGHT)
      .attr('fill', '#fffdf8');

    const xAxis = root
      .selectAll('.x-axis')
      .data([null])
      .join('g')
      .attr('class', 'x-axis')
      .attr('transform', `translate(0, ${MARGIN.top + plottingHeight})`)
      .call(d3.axisBottom(xScale).ticks(8));

    const yAxis = root
      .selectAll('.y-axis')
      .data([null])
      .join('g')
      .attr('class', 'y-axis')
      .attr('transform', `translate(${MARGIN.left}, 0)`)
      .call(d3.axisLeft(yScale).ticks(5));

    styleAxis(xAxis);
    styleAxis(yAxis);

    root
      .selectAll('.x-label')
      .data([null])
      .join('text')
      .attr('class', 'x-label')
      .attr('x', MARGIN.left + plottingWidth / 2)
      .attr('y', HEIGHT - 8)
      .attr('text-anchor', 'middle')
      .attr('fill', '#5b6b69')
      .attr('font-size', 12)
      .attr('font-family', '"IBM Plex Sans", "Avenir Next", "Segoe UI", sans-serif')
      .text('Acoustic cue value');

    root
      .selectAll('.y-label')
      .data([null])
      .join('text')
      .attr('class', 'y-label')
      .attr('transform', `translate(18, ${MARGIN.top + plottingHeight / 2}) rotate(-90)`)
      .attr('text-anchor', 'middle')
      .attr('fill', '#5b6b69')
      .attr('font-size', 12)
      .attr('font-family', '"IBM Plex Sans", "Avenir Next", "Segoe UI", sans-serif')
      .text('Probability density');

    const lineGenerator = d3
      .line()
      .curve(d3.curveMonotoneX)
      .x((datum) => xScale(datum.x))
      .y((datum) => yScale(datum.y));

    const areaGenerator = d3
      .area()
      .curve(d3.curveMonotoneX)
      .x((datum) => xScale(datum.x))
      .y0(yScale(0))
      .y1((datum) => yScale(datum.y));

    root
      .selectAll('.overlap-area')
      .data([overlapSeries])
      .join('path')
      .attr('class', 'overlap-area')
      .attr('fill', 'rgba(41, 105, 85, 0.20)')
      .attr('stroke', 'none')
      .transition(transition)
      .attr('d', areaGenerator);

    root
      .selectAll('.density-line-a')
      .data([seriesA])
      .join('path')
      .attr('class', 'density-line-a')
      .attr('fill', 'none')
      .attr('stroke', '#0b7285')
      .attr('stroke-width', 3)
      .attr('stroke-linecap', 'round')
      .transition(transition)
      .attr('d', lineGenerator);

    root
      .selectAll('.density-line-b')
      .data([seriesB])
      .join('path')
      .attr('class', 'density-line-b')
      .attr('fill', 'none')
      .attr('stroke', '#c65d3a')
      .attr('stroke-width', 3)
      .attr('stroke-linecap', 'round')
      .transition(transition)
      .attr('d', lineGenerator);

    root
      .selectAll('.mean-guides')
      .data([
        { value: meanA, color: '#0b7285' },
        { value: meanB, color: '#c65d3a' },
      ])
      .join('line')
      .attr('class', 'mean-guides')
      .attr('stroke-dasharray', '5 6')
      .attr('stroke-width', 1.5)
      .transition(transition)
      .attr('stroke', (datum) => datum.color)
      .attr('x1', (datum) => xScale(datum.value))
      .attr('x2', (datum) => xScale(datum.value))
      .attr('y1', yScale(0))
      .attr('y2', MARGIN.top);

    root
      .selectAll('.decision-boundary')
      .data(decisionBoundaries, (datum) => `${datum}`)
      .join('line')
      .attr('class', 'decision-boundary')
      .attr('stroke', '#8a6b39')
      .attr('stroke-dasharray', '3 5')
      .attr('stroke-width', 1.4)
      .attr('opacity', 0.9)
      .transition(transition)
      .attr('x1', (datum) => xScale(datum))
      .attr('x2', (datum) => xScale(datum))
      .attr('y1', yScale(0))
      .attr('y2', MARGIN.top + 10);

    root
      .selectAll('.decision-boundary-label')
      .data(decisionBoundaries)
      .join('text')
      .attr('class', 'decision-boundary-label')
      .attr('text-anchor', 'middle')
      .attr('fill', '#8a6b39')
      .attr('font-size', 11)
      .attr('font-family', '"IBM Plex Sans", "Avenir Next", "Segoe UI", sans-serif')
      .transition(transition)
      .attr('x', (datum) => xScale(datum))
      .attr('y', MARGIN.top + 8)
      .text('boundary');

    const handleSelection = root
      .selectAll('.interactive-handle')
      .data(handleSeries, (datum) => datum.key)
      .join('circle')
      .attr('class', (datum) => `interactive-handle interactive-handle-${datum.kind}`)
      .attr('r', (datum) => (datum.kind === 'center' ? 7 : 6))
      .attr('fill', '#fffdf8')
      .attr('stroke-width', 2.5)
      .style('cursor', (datum) => datum.cursor)
      .style('touch-action', 'none')
      .call(
        d3
          .drag()
          .on('drag', (event, datum) => {
            const [pointerX] = d3.pointer(event, svg.node());
            const nextX = clampValue(xScale.invert(pointerX), domainMin, domainMax);

            if (datum.kind === 'edge') {
              datum.onDrag(clampValue(nextX, datum.anchor + Math.sqrt(0.2), domainMax));
            } else {
              datum.onDrag(nextX);
            }
          }),
      );

    handleSelection
      .transition(transition)
      .attr('stroke', (datum) => datum.color)
      .attr('cx', (datum) => xScale(datum.x))
      .attr('cy', (datum) => yScale(datum.y));

    const tokenGroup = root
      .selectAll('.token-layer')
      .data(showSimulatedTokens ? [tokenDisplayData] : [])
      .join('g')
      .attr('class', 'token-layer');

    tokenGroup
      .selectAll('.token-a')
      .data((datum) => datum.filter((token) => token.source === 'A'), (datum) => datum.id)
      .join('circle')
      .attr('class', 'token-a')
      .attr('r', 4.25)
      .attr('stroke-width', 1.5)
      .attr('fill', (datum) => (datum.predicted === 'A' ? '#0b7285' : '#c65d3a'))
      .attr('stroke', '#0b7285')
      .attr('opacity', 0.88)
      .transition(transition)
      .attr('cx', (datum) => xScale(datum.x))
      .attr(
        'cy',
        (datum) => yScale(maxY * (0.08 + datum.rowIndex * 0.085 + (datum.sourceIndex % 5) * 0.009)),
      );

    tokenGroup
      .selectAll('.token-b')
      .data((datum) => datum.filter((token) => token.source === 'B'), (datum) => datum.id)
      .join('rect')
      .attr('class', 'token-b')
      .attr('width', 8)
      .attr('height', 8)
      .attr('rx', 1.2)
      .attr('stroke-width', 1.5)
      .attr('fill', (datum) => (datum.predicted === 'A' ? '#0b7285' : '#c65d3a'))
      .attr('stroke', '#c65d3a')
      .attr('opacity', 0.88)
      .transition(transition)
      .attr('x', (datum) => xScale(datum.x) - 4)
      .attr(
        'y',
        (datum) =>
          yScale(maxY * (0.08 + datum.rowIndex * 0.085 + (datum.sourceIndex % 5) * 0.009)) - 4,
      );
  }, [
    decisionBoundaries,
    densityA,
    densityB,
    grid,
    meanA,
    meanB,
    onDragMeanA,
    onDragMeanB,
    onDragVarianceA,
    onDragVarianceB,
    overlap,
    showSimulatedTokens,
    simulatedTokens,
    varianceA,
    varianceB,
  ]);

  function setRefs(node) {
    localRef.current = node;

    if (typeof ref === 'function') {
      ref(node);
      return;
    }

    if (ref) {
      ref.current = node;
    }
  }

  return (
    <div className="plot-frame">
      <svg
        ref={setRefs}
        className="plot-svg"
        viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
        role="img"
        aria-label="Prevalence-weighted density plot for the current category simulation"
      />
    </div>
  );
});

export default DensityPlot;
