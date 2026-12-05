'use strict';

function replayProjection(fixture, cursor) {
  const nodes = fixture.nodes.filter((_, index) => index <= cursor % fixture.nodes.length);
  const edgeLimit = cursor % (fixture.edges.length + 1);
  return {
    cursor,
    nodes: nodes.length,
    edges: fixture.edges.slice(0, edgeLimit).length,
  };
}

function replayDeterministic(fixture) {
  const one = replayProjection(fixture, 250);
  const two = replayProjection(fixture, 250);
  return one.nodes === two.nodes && one.edges === two.edges;
}

module.exports = { replayProjection, replayDeterministic };
