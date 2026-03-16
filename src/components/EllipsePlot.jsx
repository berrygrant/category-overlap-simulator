import { useEffect, useRef } from 'react';
import * as d3 from 'd3';
import { covarianceEllipsePoints } from '../utils/stats.js';

const WIDTH = 760;
const HEIGHT = 420;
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

function subsample(points, targetCount = 180) {
  if (points.length <= targetCount) {
    return points;
  }

  const step = Math.ceil(points.length / targetCount);
  return points.filter((_, index) => index % step === 0);
}

function paddedExtent(values) {
  const extent = d3.extent(values);
  const span = Math.max((extent[1] ?? 1) - (extent[0] ?? 0), 1);

  return [extent[0] - span * 0.1, extent[1] + span * 0.1];
}

export default function EllipsePlot({
  samplesA,
  samplesB,
  meanA,
  meanB,
  covarianceA,
  covarianceB,
}) {
  const svgRef = useRef(null);

  useEffect(() => {
    const svg = d3.select(svgRef.current);
    const plottingWidth = WIDTH - MARGIN.left - MARGIN.right;
    const plottingHeight = HEIGHT - MARGIN.top - MARGIN.bottom;
    const ellipseA = covarianceEllipsePoints(meanA, covarianceA);
    const ellipseB = covarianceEllipsePoints(meanB, covarianceB);
    const plottedSamplesA = subsample(samplesA);
    const plottedSamplesB = subsample(samplesB);
    const plotPoints = [...plottedSamplesA, ...plottedSamplesB, ...ellipseA, ...ellipseB];
    const xScale = d3
      .scaleLinear()
      .domain(paddedExtent(plotPoints.map((point) => point.x)))
      .range([MARGIN.left, MARGIN.left + plottingWidth]);
    const yScale = d3
      .scaleLinear()
      .domain(paddedExtent(plotPoints.map((point) => point.y)))
      .range([MARGIN.top + plottingHeight, MARGIN.top]);

    const transition = svg.transition().duration(320).ease(d3.easeCubicOut);
    const root = svg.selectAll('.ellipse-root').data([null]).join('g').attr('class', 'ellipse-root');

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
      .text('F2-like dimension');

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
      .text('F1-like dimension');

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
      .selectAll('.centroid-link')
      .data([[meanA, meanB]])
      .join('path')
      .attr('class', 'centroid-link')
      .attr('fill', 'none')
      .attr('stroke', '#8b9795')
      .attr('stroke-dasharray', '6 5')
      .attr('stroke-width', 1.5)
      .transition(transition)
      .attr('d', linkLineGenerator);

    root
      .selectAll('.sample-a')
      .data(plottedSamplesA)
      .join('circle')
      .attr('class', 'sample-a')
      .attr('r', 2.5)
      .attr('fill', 'rgba(11, 114, 133, 0.28)')
      .transition(transition)
      .attr('cx', (datum) => xScale(datum.x))
      .attr('cy', (datum) => yScale(datum.y));

    root
      .selectAll('.sample-b')
      .data(plottedSamplesB)
      .join('circle')
      .attr('class', 'sample-b')
      .attr('r', 2.5)
      .attr('fill', 'rgba(198, 93, 58, 0.28)')
      .transition(transition)
      .attr('cx', (datum) => xScale(datum.x))
      .attr('cy', (datum) => yScale(datum.y));

    root
      .selectAll('.ellipse-fill-a')
      .data([ellipseA])
      .join('path')
      .attr('class', 'ellipse-fill-a')
      .attr('fill', 'rgba(11, 114, 133, 0.16)')
      .attr('stroke', 'none')
      .transition(transition)
      .attr('d', ellipseLineGenerator);

    root
      .selectAll('.ellipse-fill-b')
      .data([ellipseB])
      .join('path')
      .attr('class', 'ellipse-fill-b')
      .attr('fill', 'rgba(198, 93, 58, 0.16)')
      .attr('stroke', 'none')
      .transition(transition)
      .attr('d', ellipseLineGenerator);

    root
      .selectAll('.ellipse-outline-a')
      .data([ellipseA])
      .join('path')
      .attr('class', 'ellipse-outline-a')
      .attr('fill', 'none')
      .attr('stroke', '#0b7285')
      .attr('stroke-width', 2.5)
      .transition(transition)
      .attr('d', ellipseLineGenerator);

    root
      .selectAll('.ellipse-outline-b')
      .data([ellipseB])
      .join('path')
      .attr('class', 'ellipse-outline-b')
      .attr('fill', 'none')
      .attr('stroke', '#c65d3a')
      .attr('stroke-width', 2.5)
      .transition(transition)
      .attr('d', ellipseLineGenerator);

    root
      .selectAll('.centroid-a')
      .data([meanA])
      .join('circle')
      .attr('class', 'centroid-a')
      .attr('r', 5)
      .attr('fill', '#0b7285')
      .transition(transition)
      .attr('cx', (datum) => xScale(datum.x))
      .attr('cy', (datum) => yScale(datum.y));

    root
      .selectAll('.centroid-b')
      .data([meanB])
      .join('circle')
      .attr('class', 'centroid-b')
      .attr('r', 5)
      .attr('fill', '#c65d3a')
      .transition(transition)
      .attr('cx', (datum) => xScale(datum.x))
      .attr('cy', (datum) => yScale(datum.y));
  }, [covarianceA, covarianceB, meanA, meanB, samplesA, samplesB]);

  return (
    <div className="plot-frame">
      <svg
        ref={svgRef}
        className="plot-svg"
        viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
        role="img"
        aria-label="Bivariate vowel-space plot with covariance ellipses for two distributions"
      />
    </div>
  );
}
