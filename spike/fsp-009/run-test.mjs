import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';

const ROOT = path.dirname(fileURLToPath(import.meta.url));
const RESULTS = path.join(ROOT, 'results');
fs.mkdirSync(RESULTS, { recursive: true });
const require = createRequire(import.meta.url);
const { createFixtures } = require('./harness/fixtures.cjs');
const { measure } = require('./harness/benchmark.cjs');
const renderers = require('./harness/renderers.cjs');
const { assessAccessibility } = require('./harness/accessibility.cjs');
const { replayProjection, replayDeterministic } = require('./harness/replay.cjs');

const fixtures = createFixtures();
const measurements = [];
for (const fixture of fixtures) {
  for (const rendererName of ['svg', 'canvas', 'hybrid']) {
    measurements.push(measure(rendererName, fixture, renderers[rendererName], 5));
  }
}

const accessibility = fixtures.map((fixture) => ({
  fixture: fixture.name,
  ...assessAccessibility(fixture),
}));

const replay = fixtures.map((fixture) => ({
  fixture: fixture.name,
  deterministic: replayDeterministic(fixture),
  cursor250: replayProjection(fixture, 250),
}));

const violations = fixtures.flatMap((fixture) =>
  ['svg', 'canvas', 'hybrid'].flatMap((name) => {
    const renderer = renderers[name];
    const layout = renderer.layout(fixture);
    const draw = renderer.draw(fixture, layout);
    return draw.violations.map((violation) => ({
      fixture: fixture.name,
      renderer: name,
      violation,
    }));
  })
);

const evidenceAware = measurements.every((measurement) => {
  const fixture = fixtures.find((item) => item.name === measurement.fixture);
  const edgeAndNodeEvidence = fixture.nodes.every((node) => ['observed', 'static', 'inferred'].includes(node.evidence)) &&
    fixture.edges.every((edge) => ['observed', 'static', 'inferred'].includes(edge.evidence));
  return edgeAndNodeEvidence;
});

const report = {
  runTimestamp: new Date().toISOString(),
  environment: {
    os: `${os.platform()} ${os.release()} ${os.arch()}`,
    node: process.version,
  },
  measurements,
  accessibility,
  replay,
  violations,
  evidenceAware,
  acceptance: {
    evidenceAware,
    noTraceGapAsApplicationEvent: fixtures.every((fixture) =>
      fixture.timeline
        .filter((item) => item.kind === 'trace-gap')
        .every((item) => item.evidence === 'unavailable')
    ),
    replayDeterministic: replay.every((item) => item.deterministic),
    accessibilityChecksPassed: accessibility.every((item) =>
      item.keyboardNavigation &&
      item.evidenceLabels &&
      item.noColorOnlyEvidence &&
      item.reducedMotionControl &&
      item.timelineTextAlternative &&
      item.unavailableNotEdge
    ),
  },
  recommendation: {
    small: 'svg',
    medium: 'canvas',
    dense: 'hybrid',
    stress: 'canvas-or-hybrid',
  },
};

fs.writeFileSync(path.join(RESULTS, 'comparison.json'), JSON.stringify(report, null, 2));
console.log(JSON.stringify(report, null, 2));
