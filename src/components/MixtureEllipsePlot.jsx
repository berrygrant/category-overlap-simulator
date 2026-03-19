import { useEffect, useRef } from 'react';
import * as d3 from 'd3';
import { covarianceEllipsePoints } from '../utils/stats.js';

const WIDTH = 760;
const HEIGHT = 360;
const MARGIN = {
  top: 20,
  right: 24,
  bottom: 48,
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

function paddedExtent(values) {
  const extent = d3.extent(values);
  const span = Math.max((extent[1] ?? 1) - (extent[0] ?? 0), 1);

  return [extent[0] - span * 0.1, extent[1] + span * 0.1];
}

export default function MixtureEllipsePlot({
  meanA,
  meanB,
  covarianceA,
  covarianceB,
  mixtureMean,
  mixtureCovariance,
}) {
  const svgRef = useRef(null);

  useEffect(() => {
    const svg = d3.select(svgRef.current);
    const plottingWidth = WIDTH - MARGIN.left - MARGIN.right;
    const plottingHeight = HEIGHT - MARGIN.top - MARGIN.bottom;
    const ellipseA = covarianceEllipsePoints(meanA, covarianceA);
    const ellipseB = covarianceEllipsePoints(meanB, covarianceB);
    const ellipseM = covarianceEllipsePoints(mixtureMean, mixtureCovariance);
    const plotPoints = [...ellipseA, ...ellipseB, ...ellipseM];
    const xScale = d3
      .scaleLinear()
      .domain(paddedExtent(plotPoints.map((point) => point.x)))
      .range([MARGIN.left, MARGIN.left + plottingWidth]);
    const yScale = d3
      .scaleLinear()
      .domain(paddedExtent(plotPoints.map((point) => point.y)))
      .range([MARGIN.top + plottingHeight, MARGIN.top]);

    const transition = svg.transition().duration(320).ease(d3.easeCubicOut);
    const root = svg.selectAll('.mixture-ellipse-root').data([null]).join('g').attr('class', 'mixture-ellipse-root');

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
      .call(d3.axisLeft(yScale).ticks(6));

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
      .text('Acoustic cue 1');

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
      .text('Acoustic cue 2');

    const ellipseLineGenerator = d3
      .line()
      .curve(d3.curveLinearClosed)
      .x((datum) => xScale(datum.x))
      .y((datum) => yScale(datum.y));
    const linkLineGenerator = d3
      .line()
      .curve(d3.curveLinear)
      .x((datum) => xScale(datum.x))
      .y((datum) => yScale(datum.y));

    root
      .selectAll('.mixture-fill')
      .data([ellipseM])
      .join('path')
      .attr('class', 'mixture-fill')
      .attr('fill', 'rgba(176, 126, 63, 0.18)')
      .attr('stroke', 'none')
      .transition(transition)
      .attr('d', ellipseLineGenerator);

    root
      .selectAll('.mixture-outline')
      .data([ellipseM])
      .join('path')
      .attr('class', 'mixture-outline')
      .attr('fill', 'none')
      .attr('stroke', '#8a6b39')
      .attr('stroke-width', 2.8)
      .transition(transition)
      .attr('d', ellipseLineGenerator);

    root
      .selectAll('.reference-ellipse-a')
      .data([ellipseA])
      .join('path')
      .attr('class', 'reference-ellipse-a')
      .attr('fill', 'none')
      .attr('stroke', '#0b7285')
      .attr('stroke-dasharray', '6 5')
      .attr('stroke-width', 1.8)
      .attr('opacity', 0.65)
      .transition(transition)
      .attr('d', ellipseLineGenerator);

    root
      .selectAll('.reference-ellipse-b')
      .data([ellipseB])
      .join('path')
      .attr('class', 'reference-ellipse-b')
      .attr('fill', 'none')
      .attr('stroke', '#c65d3a')
      .attr('stroke-dasharray', '6 5')
      .attr('stroke-width', 1.8)
      .attr('opacity', 0.65)
      .transition(transition)
      .attr('d', ellipseLineGenerator);

    root
      .selectAll('.centroid-link')
      .data([[meanA, meanB]])
      .join('path')
      .attr('class', 'centroid-link')
      .attr('fill', 'none')
      .attr('stroke', '#8b9795')
      .attr('stroke-dasharray', '6 5')
      .attr('stroke-width', 1.4)
      .transition(transition)
      .attr('d', linkLineGenerator);

    root
      .selectAll('.centroid-m')
      .data([mixtureMean])
      .join('circle')
      .attr('class', 'centroid-m')
      .attr('r', 5)
      .attr('fill', '#8a6b39')
      .transition(transition)
      .attr('cx', (datum) => xScale(datum.x))
      .attr('cy', (datum) => yScale(datum.y));

    root
      .selectAll('.centroid-a')
      .data([meanA])
      .join('circle')
      .attr('class', 'centroid-a')
      .attr('r', 4)
      .attr('fill', '#0b7285')
      .attr('opacity', 0.7)
      .transition(transition)
      .attr('cx', (datum) => xScale(datum.x))
      .attr('cy', (datum) => yScale(datum.y));

    root
      .selectAll('.centroid-b')
      .data([meanB])
      .join('circle')
      .attr('class', 'centroid-b')
      .attr('r', 4)
      .attr('fill', '#c65d3a')
      .attr('opacity', 0.7)
      .transition(transition)
      .attr('cx', (datum) => xScale(datum.x))
      .attr('cy', (datum) => yScale(datum.y));
  }, [covarianceA, covarianceB, meanA, meanB, mixtureCovariance, mixtureMean]);

  return (
    <div className="plot-frame">
      <svg
        ref={svgRef}
        className="plot-svg"
        viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
        role="img"
        aria-label="Prevalence-weighted summary contour with reference contours for the current two-cue simulation"
      />
    </div>
  );
}
