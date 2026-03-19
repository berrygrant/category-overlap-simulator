import { useEffect, useRef } from 'react';
import * as d3 from 'd3';

const WIDTH = 760;
const HEIGHT = 300;
const MARGIN = {
  top: 18,
  right: 24,
  bottom: 42,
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

export default function MixturePlot({ grid, mixture, densityA, densityB }) {
  const svgRef = useRef(null);

  useEffect(() => {
    const svg = d3.select(svgRef.current);
    const plottingWidth = WIDTH - MARGIN.left - MARGIN.right;
    const plottingHeight = HEIGHT - MARGIN.top - MARGIN.bottom;

    const xScale = d3
      .scaleLinear()
      .domain(d3.extent(grid))
      .range([MARGIN.left, MARGIN.left + plottingWidth]);

    const maxY = d3.max([...mixture, ...densityA, ...densityB]) ?? 1;
    const yScale = d3
      .scaleLinear()
      .domain([0, maxY * 1.15])
      .nice()
      .range([MARGIN.top + plottingHeight, MARGIN.top]);

    const mixtureSeries = grid.map((xValue, index) => ({
      x: xValue,
      y: mixture[index],
    }));
    const seriesA = grid.map((xValue, index) => ({
      x: xValue,
      y: densityA[index],
    }));
    const seriesB = grid.map((xValue, index) => ({
      x: xValue,
      y: densityB[index],
    }));

    const transition = svg.transition().duration(320).ease(d3.easeCubicOut);
    const root = svg.selectAll('.mixture-root').data([null]).join('g').attr('class', 'mixture-root');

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
      .selectAll('.mixture-area')
      .data([mixtureSeries])
      .join('path')
      .attr('class', 'mixture-area')
      .attr('fill', 'rgba(176, 126, 63, 0.18)')
      .attr('stroke', 'none')
      .transition(transition)
      .attr('d', areaGenerator);

    root
      .selectAll('.mixture-line')
      .data([mixtureSeries])
      .join('path')
      .attr('class', 'mixture-line')
      .attr('fill', 'none')
      .attr('stroke', '#8a6b39')
      .attr('stroke-width', 3)
      .attr('stroke-linecap', 'round')
      .transition(transition)
      .attr('d', lineGenerator);

    root
      .selectAll('.reference-a')
      .data([seriesA])
      .join('path')
      .attr('class', 'reference-a')
      .attr('fill', 'none')
      .attr('stroke', '#0b7285')
      .attr('stroke-width', 1.75)
      .attr('opacity', 0.45)
      .transition(transition)
      .attr('d', lineGenerator);

    root
      .selectAll('.reference-b')
      .data([seriesB])
      .join('path')
      .attr('class', 'reference-b')
      .attr('fill', 'none')
      .attr('stroke', '#c65d3a')
      .attr('stroke-width', 1.75)
      .attr('opacity', 0.45)
      .transition(transition)
      .attr('d', lineGenerator);
  }, [densityA, densityB, grid, mixture]);

  return (
    <div className="plot-frame">
      <svg
        ref={svgRef}
        className="plot-svg"
        viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
        role="img"
        aria-label="Prevalence-weighted total density for the current simulation"
      />
    </div>
  );
}
