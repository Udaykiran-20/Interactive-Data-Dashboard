import test from 'node:test';
import assert from 'node:assert/strict';
import {
  aggregateData,
  computeColumnStats,
  computeHeatmapMatrix,
  computeHistogram,
  parseDatasetAuto,
  parseDelimitedText,
  parseJsonInput,
  serializeDatasetToCsv,
} from './dataParser';

test('parseDelimitedText parses CSV with quoted commas and currency symbols', () => {
  const csv = [
    'Month,Region,Revenue,Units',
    'Jan,"North, US","$1,250.50",15',
    'Feb,Europe,$980.00,12',
    'Mar,"North, US","$1,500",20',
  ].join('\n');

  const res = parseDelimitedText(csv);
  assert.equal(res.ok, true);
  if (!res.ok) return;

  assert.equal(res.columns.length, 4);
  assert.equal(res.columns[2].type, 'numeric');
  assert.equal(res.columns[3].type, 'numeric');
  assert.equal(res.rows.length, 3);
  assert.equal(res.rows[0].Region, 'North, US');
  assert.equal(res.rows[0].Revenue, 1250.5);
  assert.equal(res.rows[2].Units, 20);
});

test('parseJsonInput validates and normalizes JSON arrays', () => {
  const json = JSON.stringify([
    { channel: 'Direct', visits: 420, conversion: '4.5%' },
    { channel: 'Search', visits: 810, conversion: '3.2%' },
  ]);

  const res = parseJsonInput(json);
  assert.equal(res.ok, true);
  if (!res.ok) return;

  assert.equal(res.columns[1].type, 'numeric');
  assert.equal(res.columns[2].type, 'numeric');
  assert.equal(res.rows[0].conversion, 4.5);
});

test('parseDatasetAuto rejects malformed or empty inputs cleanly', () => {
  const empty = parseDatasetAuto('   ');
  assert.equal(empty.ok, false);

  const headerOnly = parseDatasetAuto('ColA,ColB');
  assert.equal(headerOnly.ok, false);

  const badJson = parseDatasetAuto('[{"a": 1');
  assert.equal(badJson.ok, false);
});

test('aggregateData groups, sums, averages, and sorts accurately', () => {
  const rows = [
    { quarter: 'Q1', region: 'North', sales: 100 },
    { quarter: 'Q1', region: 'South', sales: 200 },
    { quarter: 'Q2', region: 'North', sales: 300 },
  ];

  const sumGrouped = aggregateData(rows, 'quarter', 'sales', 'sum', 'region', 'value-desc');
  assert.deepEqual(sumGrouped.seriesKeys, ['North', 'South']);
  assert.equal(sumGrouped.data[0].label, 'Q1');
  assert.equal(sumGrouped.data[0].value, 300);
  assert.equal(sumGrouped.data[0].seriesValues?.North, 100);
  assert.equal(sumGrouped.data[0].seriesValues?.South, 200);

  const avgUngrouped = aggregateData(rows, 'quarter', 'sales', 'avg');
  assert.equal(avgUngrouped.data[0].value, 150);
  assert.equal(avgUngrouped.data[1].value, 300);
});

test('computeHeatmapMatrix builds 2D matrix with accurate min/max bounds', () => {
  const rows = [
    { day: 'Mon', team: 'Core', score: 12 },
    { day: 'Mon', team: 'Growth', score: 28 },
    { day: 'Tue', team: 'Core', score: 18 },
  ];

  const matrix = computeHeatmapMatrix(rows, 'day', 'team', 'score', 'sum');
  assert.deepEqual(matrix.rowLabels, ['Mon', 'Tue']);
  assert.deepEqual(matrix.colLabels, ['Core', 'Growth']);
  assert.equal(matrix.cells['Mon']['Growth'].value, 28);
  assert.equal(matrix.cells['Tue']['Growth'].count, 0);
  assert.equal(matrix.min, 12);
  assert.equal(matrix.max, 28);
});

test('computeColumnStats and computeHistogram calculate exact descriptive statistics', () => {
  const rows = [
    { name: 'A', val: 10 },
    { name: 'B', val: 20 },
    { name: 'C', val: 30 },
    { name: 'D', val: 40 },
  ];
  const stats = computeColumnStats(rows, [
    { key: 'name', label: 'name', type: 'categorical' },
    { key: 'val', label: 'val', type: 'numeric' },
  ]);

  assert.equal(stats.length, 1);
  assert.equal(stats[0].sum, 100);
  assert.equal(stats[0].mean, 25);
  assert.equal(stats[0].median, 25);
  assert.equal(stats[0].min, 10);
  assert.equal(stats[0].max, 40);

  const bins = computeHistogram(rows, 'val', 2);
  assert.equal(bins.length, 2);
  assert.equal(bins[0].count + bins[1].count, 4);
});

test('serializeDatasetToCsv escapes commas and quotes properly', () => {
  const csv = serializeDatasetToCsv(
    [
      { key: 'label', label: 'Label', type: 'categorical' },
      { key: 'value', label: 'Value', type: 'numeric' },
    ],
    [{ label: 'Alpha, "Prime"', value: 42 }]
  );
  assert.equal(csv, 'Label,Value\n"Alpha, ""Prime""",42');
});
