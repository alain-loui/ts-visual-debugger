'use strict';

const SCALES = [
  { name: 'small', nodes: 50, edges: 100 },
  { name: 'medium', nodes: 250, edges: 1000 },
  { name: 'dense', nodes: 1000, edges: 5000 },
  { name: 'stress', nodes: 5000, edges: 25000 },
];

function createFixture(scale) {
  const nodes = [];
  const edges = [];
  for (let index = 0; index < scale.nodes; index++) {
    const evidence = index % 20 === 0 ? 'static' : index % 17 === 0 ? 'inferred' : 'observed';
    nodes.push({
      id: `node-${index}`,
      label: `SourceEntity ${index}`,
      evidence,
      captureCompleteness: index % 29 === 0 ? 'partial' : 'complete',
      x: (index * 37) % 1000,
      y: (index * 53) % 700,
    });
  }
  for (let index = 0; index < scale.edges; index++) {
    const evidence = index % 19 === 0 ? 'static' : index % 13 === 0 ? 'inferred' : 'observed';
    edges.push({
      id: `edge-${index}`,
      from: `node-${index % scale.nodes}`,
      to: `node-${(index * 7 + 3) % scale.nodes}`,
      evidence,
    });
  }
  return {
    name: scale.name,
    nodes,
    edges,
    timeline: [
      { sequence: 1, kind: 'function-enter', evidence: 'observed' },
      { sequence: 2, kind: 'trace-gap', evidence: 'unavailable' },
      { sequence: 3, kind: 'async-context', evidence: 'observed' },
    ],
  };
}

function createFixtures() {
  return SCALES.map(createFixture);
}

module.exports = { SCALES, createFixture, createFixtures };
