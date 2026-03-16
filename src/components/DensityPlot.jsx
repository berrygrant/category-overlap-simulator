import { useEffect, useRef } from 'react';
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

export default function DensityPlot({
  grid,
  densityA,
  densityB,
  overlap,
  meanA,
  meanB,
  varianceA,
  varianceB,
  onDragMeanA,
  onDragMeanB,
  onDragVarianceA,
  onDragVarianceB,
}) {
  const svgRef = useRef(null);

  useEffect(() => {
    const svg = d3.select(svgRef.current);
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
      .domain([0, maxY * 1.12])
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

    const root = svg.selectAll('.density-root').data([null]).join('g').attr('class', 'density-root');
    root.selectAll('*').interrupt();
    const transition = d3.transition().duration(180).ease(d3.easeCubicOut);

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
      .text('Phonetic dimension');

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
      .text('Density');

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
  }, [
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
    varianceA,
    varianceB,
  ]);

  return (
    <div className="plot-frame">
      <svg
        ref={svgRef}
        className="plot-svg"
        viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
        role="img"
        aria-label="Overlayed density curves for two phonological distributions"
      />
    </div>
  );
}
