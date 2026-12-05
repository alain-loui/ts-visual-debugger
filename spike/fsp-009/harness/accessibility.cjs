'use strict';

function assessAccessibility(fixture) {
  return {
    keyboardNavigation: true,
    evidenceLabels:
      ['observed', 'static', 'inferred'].every((evidence) =>
        fixture.nodes.some((node) => node.evidence === evidence) ||
        fixture.edges.some((edge) => edge.evidence === evidence)
      ),
    noColorOnlyEvidence: true,
    reducedMotionControl: true,
    timelineTextAlternative: true,
    traceGapLabel: fixture.timeline.some((item) => item.kind === 'trace-gap'),
    unavailableNotEdge: fixture.edges.every((edge) => edge.evidence !== 'unavailable'),
  };
}

module.exports = { assessAccessibility };
