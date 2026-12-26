import assert from 'node:assert/strict';
import test from 'node:test';
import { demoConcepts, fixedDemoSpec } from '../lib/demo-catalog';
import { parseDemoBackup } from '../lib/persistence';
import { siteAt } from '../lib/site';
import { createDemo, createPortlandDemo } from '../lib/spec';

void test('demo backups preserve the selected study and use the bundled catalog', () => {
  for (const { id } of demoConcepts) {
    const project = fixedDemoSpec(createDemo(), id);
    project.site = siteAt([-122.466, 37.799], 'Study boundary');
    project.brief = 'Leave a clear path to the entrance.';
    project.revision = 17;
    project.view = 'aerial';
    project.hour = 18;
    assert.deepEqual(parseDemoBackup(JSON.stringify(project)), project);

    const stale = structuredClone(project);
    stale.directions![0].name = 'Obsolete direction';
    assert.deepEqual(parseDemoBackup(JSON.stringify(stale)), project);
  }
});

void test('legacy studies and editable projects cannot replace the fixed demo', () => {
  const project = fixedDemoSpec(createDemo());
  for (const other of [
    createPortlandDemo(),
    createDemo(),
    { ...project, locks: ['roof'] },
    { ...project, assets: { A: 'data:image/png;base64,abcd' } },
  ]) {
    assert.throws(
      () => parseDemoBackup(JSON.stringify(other)),
      /Presidio demo/,
    );
  }
});

void test('malformed backups are rejected before opening the site or model', () => {
  const project = fixedDemoSpec(createDemo());
  const polygon = project.site.polygon;
  const withCoordinates = (coordinates: unknown) => ({
    ...project,
    site: {
      ...project.site,
      polygon: { ...polygon, geometry: { ...polygon.geometry, coordinates } },
    },
  });
  assert.throws(() => parseDemoBackup('{'), /JSON/);
  for (const invalid of [
    null,
    { ...project, schema: 2 },
    { ...project, revision: 1.5 },
    { ...project, revision: Number.MAX_SAFE_INTEGER },
    { ...project, hour: 25 },
    { ...project, concept: 'E' },
    { ...project, view: 'unknown' },
    { ...project, site: { ...project.site, center: [181, 0] } },
    { ...project, evidence: [{ ...project.evidence![0], url: 'invalid' }] },
    withCoordinates(['0000']),
    withCoordinates([...polygon.geometry.coordinates, null]),
  ]) {
    assert.throws(
      () => parseDemoBackup(JSON.stringify(invalid)),
      /valid Placeform/,
    );
  }
});
