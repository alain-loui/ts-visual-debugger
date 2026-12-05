'use strict';

function evidenceCounts(fixture) {
  const counts = { observed: 0, static: 0, inferred: 0, unavailable: 0 };
  for (const node of fixture.nodes) {
    if (counts[node.evidence] !== undefined) counts[node.evidence]++;
  }
  for (const edge of fixture.edges) {
    if (counts[edge.evidence] !== undefined) counts[edge.evidence]++;
  }
  return counts;
}

function validatePresentation(fixture) {
  const violations = [];
  for (const node of fixture.nodes) {
    if (node.evidence === 'unavailable') {
      violations.push(`unavailable node rendered: ${node.id}`);
    }
  }
  for (const edge of fixture.edges) {
    if (edge.evidence === 'unavailable') {
      violations.push(`unavailable edge rendered: ${edge.id}`);
    }
  }
  for (const item of fixture.timeline) {
    if (item.kind === 'trace-gap' && item.evidence !== 'unavailable') {
      violations.push(`trace gap lacks unavailable evidence: ${item.sequence}`);
    }
  }
  return violations;
}

function svgLayout(fixture) {
  return fixture.nodes.map((node, index) => ({
    id: node.id,
    x: node.x,
    y: node.y,
    domNode: true,
  }));
}

function svgDraw(fixture, layout) {
  let domEstimate = 0;
  for (const node of layout) domEstimate++;
  for (const edge of fixture.edges) domEstimate++;
  return { kind: 'svg', domEstimate, evidence: evidenceCounts(fixture), violations: validatePresentation(fixture) };
}

function svgIncrementalUpdate(fixture, draw) {
  draw.lastPatchBytes = JSON.stringify(fixture.timeline).length;
  return draw;
}

function canvasLayout(fixture) {
  const layout = [];
  for (let index = 0; index < fixture.nodes.length; index++) {
    layout.push({ id: fixture.nodes[index].id, x: fixture.nodes[index].x, y: fixture.nodes[index].y });
  }
  return layout;
}

function canvasDraw(fixture, layout) {
  return {
    kind: 'canvas',
    domEstimate: 1,
    buffers: 2,
    evidence: evidenceCounts(fixture),
    violations: validatePresentation(fixture),
  };
}

function canvasIncrementalUpdate(fixture, draw) {
  draw.lastPatchBytes = JSON.stringify(fixture.timeline).length;
  return draw;
}

function hybridLayout(fixture) {
  return canvasLayout(fixture);
}

function hybridDraw(fixture, layout) {
  return {
    kind: 'hybrid',
    domEstimate: 1 + fixture.nodes.filter((node) => node.evidence !== 'unavailable').length,
    buffers: 2,
    evidence: evidenceCounts(fixture),
    violations: validatePresentation(fixture),
  };
}

function hybridIncrementalUpdate(fixture, draw) {
  draw.lastPatchBytes = JSON.stringify(fixture.timeline).length;
  return draw;
}

const svg = { layout: svgLayout, draw: svgDraw, incrementalUpdate: svgIncrementalUpdate };
const canvas = { layout: canvasLayout, draw: canvasDraw, incrementalUpdate: canvasIncrementalUpdate };
const hybrid = { layout: hybridLayout, draw: hybridDraw, incrementalUpdate: hybridIncrementalUpdate };

module.exports = { svg, canvas, hybrid, validatePresentation, evidenceCounts };
