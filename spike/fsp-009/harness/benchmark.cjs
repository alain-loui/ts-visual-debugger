'use strict';

function percentile(values, fraction) {
  if (!values.length) return 0;
  const sorted = [...values].sort((a, b) => a - b);
  return sorted[Math.min(sorted.length - 1, Math.floor((sorted.length - 1) * fraction))];
}

function measure(name, fixture, renderer, repeat = 5) {
  const frameMs = [];
  const layoutMs = [];
  const updateMs = [];
  let memoryPeak = 0;
  for (let run = 0; run < repeat; run++) {
    const startLayout = process.hrtime.bigint();
    const layout = renderer.layout(fixture);
    layoutMs.push(Number(process.hrtime.bigint() - startLayout) / 1e6);

    const startFrame = process.hrtime.bigint();
    const draw = renderer.draw(fixture, layout);
    frameMs.push(Number(process.hrtime.bigint() - startFrame) / 1e6);

    const startUpdate = process.hrtime.bigint();
    renderer.incrementalUpdate(fixture, draw);
    updateMs.push(Number(process.hrtime.bigint() - startUpdate) / 1e6);
    memoryPeak = Math.max(memoryPeak, process.memoryUsage().heapUsed);
  }
  return {
    renderer: name,
    fixture: fixture.name,
    nodes: fixture.nodes.length,
    edges: fixture.edges.length,
    repeat,
    layoutMedianMs: percentile(layoutMs, 0.5),
    layoutP95Ms: percentile(layoutMs, 0.95),
    frameMedianMs: percentile(frameMs, 0.5),
    frameP95Ms: percentile(frameMs, 0.95),
    updateMedianMs: percentile(updateMs, 0.5),
    updateP95Ms: percentile(updateMs, 0.95),
    memoryPeakBytes: memoryPeak,
  };
}

module.exports = { measure, percentile };
