import { readFileSync } from 'node:fs';
import assert from 'node:assert/strict';
import { test } from 'node:test';

const workflow = JSON.parse(readFileSync(new URL('./workflow.json', import.meta.url), 'utf8'));
const [trigger, source, check, recovery] = workflow.nodes;

// Run the code embedded in this project's trusted export with the one n8n input method it uses.
function run(node, input) {
  const execute = new Function('$input', node.parameters.jsCode);
  const items = execute({ first: () => ({ json: input }) });
  assert.equal(items.length, 1);
  return items[0].json;
}

test('manual trigger connects all three Code nodes in order', () => {
  assert.equal(workflow.active, false);
  assert.equal(trigger.type, 'n8n-nodes-base.manualTrigger');
  for (const [index, node] of [source, check, recovery].entries()) {
    assert.equal(node.type, 'n8n-nodes-base.code');
    const previous = workflow.nodes[index];
    assert.equal(workflow.connections[previous.name].main[0][0].node, node.name);
  }
});

test('known contacts, repeated rows and invalid IDs are skipped', () => {
  const { firstRun, secondRun } = run(check, run(source));
  assert.deepEqual(firstRun.insert, [{ id: 'new', contact: 'DEMO0101' }]);
  assert.deepEqual(firstRun.skipped.map(row => row.reason),
    ['duplicate', 'duplicate', 'invalid contact key']);
  assert.deepEqual(secondRun.insert, []);
  assert.equal(secondRun.skipped.length, 4);
});

test('failed writes leave the original CRM intact and retries insert once', () => {
  const result = run(recovery, run(check, run(source)));
  assert.equal(result.received, 4);
  assert.deepEqual(result.recovery.failures, ['Simulated CRM outage before commit']);
  assert.deepEqual(result.recovery.afterFailure, ['DEMO0100']);
  assert.deepEqual(result.recovery.retry, ['DEMO0101']);
  assert.deepEqual(result.recovery.replay, []);
});

test('formatted saved keys and missing or non-string contacts', () => {
  const batch = [{ contact: 'DEMO0200' }, {}, { contact: null }, { contact: 200 }];
  const { firstRun } = run(check, { saved: [' demo-0200 '], batch });
  assert.deepEqual(firstRun.insert, []);
  assert.equal(firstRun.skipped[0].reason, 'duplicate');
  assert.equal(firstRun.skipped.filter(row => row.reason === 'invalid contact key').length, 3);
});

test('an empty batch produces no writes', () => {
  const result = run(recovery, run(check, { saved: [], batch: [] }));
  assert.deepEqual(result.recovery.retry, []);
  assert.deepEqual(result.recovery.replay, []);
});
