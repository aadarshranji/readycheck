import assert from 'node:assert';
import { scoreIssue, summarizeProject, adfToText, acTemplate } from '../src/scoring.js';

const bad = scoreIssue({ key: 'KAN-1', summary: 'fix bug', descriptionText: '', typeName: 'Story', priority: 'Medium', estimate: null, links: [] });
assert.equal(bad.verdict, 'Not ready'); assert.ok(bad.score < 30, 'bad score ' + bad.score);

const goodIn = {
  key: 'KAN-2', summary: 'Shoppers can save a cart and resume it on another device',
  descriptionText: 'Customers lose carts when they switch from phone to laptop, which costs us conversions. This affects logged in shoppers on every platform and support gets tickets daily. See https://example.com/spec\nAcceptance criteria\n- Given a saved cart, when I log in elsewhere, then I see the same items',
  typeName: 'Story', priority: 'High', estimate: 5, assignee: 'Sam', links: [{ type: 'Relates', direction: 'outward', key: 'KAN-3', resolved: false }],
};
const good = scoreIssue(goodIn);
assert.equal(good.verdict, 'Ready', JSON.stringify(good.missing));

const blocked = scoreIssue({ ...goodIn, key: 'KAN-4', links: [{ type: 'Blocks', direction: 'inward', key: 'KAN-9', resolved: false }] });
assert.equal(blocked.score, 90); assert.ok(blocked.missing.some(m => m.id === 'blockers'));

const adf = { type: 'doc', content: [{ type: 'heading', content: [{ type: 'text', text: 'Acceptance criteria' }] }, { type: 'paragraph', content: [{ type: 'text', text: 'hi' }] }] };
assert.match(adfToText(adf), /Acceptance criteria\nhi/);

const s = summarizeProject([bad, good, blocked]);
assert.equal(s.total, 3); assert.equal(s.ready, 1);
// unfilled template must NOT pass acceptance or description
const tmpl = scoreIssue({ key: 'KAN-5', summary: 'fix bug', descriptionText: acTemplate({ typeName: 'Story' }), typeName: 'Story', links: [] });
assert.ok(tmpl.missing.some(m => m.id === 'acceptance'), 'unfilled template passed AC');
assert.ok(tmpl.missing.some(m => m.id === 'description'), 'unfilled template passed description');
assert.match(tmpl.missing.find(m => m.id === 'acceptance').fix, /placeholders/);
const bugT = scoreIssue({ key: 'KAN-6', summary: 'Checkout broken on Safari', descriptionText: acTemplate({ typeName: 'Bug' }), typeName: 'Bug', links: [] });
assert.ok(bugT.missing.some(m => m.id === 'acceptance'), 'empty bug template passed repro');
const bugFilled = scoreIssue({ key: 'KAN-7', summary: 'Checkout broken on Safari', typeName: 'Bug', links: [],
  descriptionText: 'Steps to reproduce\n1. Open Safari\n2. Click pay\nExpected: sheet opens\nActual: nothing happens' });
assert.ok(!bugFilled.missing.some(m => m.id === 'acceptance'), 'filled bug repro failed');
console.log('all scoring tests passed', { bad: bad.score, good: good.score, blocked: blocked.score });
const noEst = scoreIssue({ key: 'KAN-8', summary: 'Shoppers can save a cart and resume it', typeName: 'Story', estimateSupported: false, links: [] });
if (noEst.checks.some(c => c.id === 'estimate')) throw new Error('estimate check should be skipped when unsupported');
console.log('estimate skip ok');
