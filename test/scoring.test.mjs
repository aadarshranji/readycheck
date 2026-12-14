import assert from 'node:assert';
import { scoreIssue, summarizeProject, adfToText } from '../src/scoring.js';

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
console.log('all scoring tests passed', { bad: bad.score, good: good.score, blocked: blocked.score });
