// ReadyCheck scoring: pure functions, no Forge imports, so it is unit-testable.

// Flatten Atlassian Document Format (or plain string) into text, keeping line breaks.
export function adfToText(node) {
  if (!node) return '';
  if (typeof node === 'string') return node;
  if (Array.isArray(node)) return node.map(adfToText).join('');
  let out = '';
  if (node.type === 'text') out += node.text || '';
  if (node.type === 'hardBreak') out += '\n';
  if (node.type === 'taskItem') out += '[ ] ';
  if (node.type === 'listItem') out += '- ';
  if (node.content) out += adfToText(node.content);
  if (['paragraph', 'heading', 'listItem', 'taskItem', 'codeBlock', 'blockquote'].includes(node.type)) out += '\n';
  return out;
}

const VAGUE = /^(fix|bug|issue|update|change|stuff|todo|misc|test|task|improve)( (it|this|stuff|things|bug|issue))?\.?$/i;
const AC_HEADING = /(acceptance criteria|definition of done|\bAC\b|done when|success criteria)/i;
const GWT = /\bgiven\b[\s\S]{0,200}\bwhen\b[\s\S]{0,200}\bthen\b/i;
const CHECKLIST = /^\s*(\[ \]|\[x\]|- |\* |\d+\.)/gim;

// issue: { key, summary, descriptionText, typeName, statusCategory, assignee, priority,
//          estimate (number|null), labels[], components[], links[{type, direction, resolved}],
//          remoteLinkCount, subtaskCount }
export function scoreIssue(issue) {
  const checks = [];
  const add = (id, label, weight, pass, fix) => checks.push({ id, label, weight, pass: !!pass, fix });
  const rawDesc = (issue.descriptionText || '').trim();
  // Unfilled template lines like "<starting state>" don't count as real content.
  const PLACEHOLDER = /<[a-z][a-z /-]*>/i;
  const unfilled = rawDesc.split('\n').filter(l => PLACEHOLDER.test(l)).length;
  const desc = rawDesc.split('\n').filter(l => !PLACEHOLDER.test(l)).join('\n').trim();
  const TEMPLATE_WORDS = /^(steps to reproduce|expected|actual|acceptance criteria|tests added|docs \/ release notes updated|the bug no longer reproduces.*|a regression test covers it|\d+\.|- \[ \]|\[ \])$/i;
  const words = desc.split('\n').map(l => l.replace(/^[-*\s\[\]x]+/i, '').trim()).filter(l => l && !TEMPLATE_WORDS.test(l)).join(' ').split(/\s+/).filter(Boolean).length;
  const isBug = /bug/i.test(issue.typeName || '');
  const isEpic = /epic/i.test(issue.typeName || '');

  const summary = (issue.summary || '').trim();
  add('summary', 'Clear, specific summary', 10,
    summary.length >= 15 && !VAGUE.test(summary),
    'Rewrite the summary as "<who> can <do what>" or "<thing> fails when <condition>".');

  add('description', 'Description explains the why', 20,
    words >= 25,
    words === 0 ? 'Add a description: the problem, who it affects, and why it matters now.'
                : `Description is only ${words} words. Add context: the problem, who it affects, and why now.`);

  // Only list items with real (non-template) text count toward a checklist.
  const checklistItems = desc.split('\n').filter(l => /^\s*(\[ \]|\[x\]|- |\* |\d+\.)/i.test(l))
    .map(l => l.replace(/^\s*(\[ \]|\[x\]|- \[ \]|- |\* |\d+\.)\s*/i, '').trim())
    .filter(t => t.length > 3 && !TEMPLATE_WORDS.test(t)).length;
  const hasAC = (GWT.test(desc) || checklistItems >= 3 || (AC_HEADING.test(desc) && words >= 10)) && unfilled === 0;
  if (isBug) {
    const hasRepro = /(steps to reproduce|repro)/i.test(rawDesc) && /expected:?[ \t]*(\S|\n+(?!actual)\S)/i.test(desc) && /actual:?[ \t]*(\S|\n+(?!acceptance)\S)/i.test(desc);
    add('acceptance', 'Repro steps + expected vs actual', 25, hasRepro || hasAC,
      'Add "Steps to reproduce", "Expected" and "Actual" sections.');
  } else {
    add('acceptance', 'Testable acceptance criteria', 25, hasAC,
      unfilled ? `Fill in the template: ${unfilled} line(s) still have <placeholders>.`
               : 'Add acceptance criteria, e.g. "Given ..., when ..., then ...". Use the "Add AC template" button.');
  }

  if (!isEpic && issue.estimateSupported !== false) {
    add('estimate', 'Estimated', 10, issue.estimate !== null && issue.estimate !== undefined,
      'Add a story point or time estimate so it can be planned.');
  }

  add('owner', 'Has an owner', 10, !!issue.assignee, 'Assign someone who will drive it.');

  add('priority', 'Priority set deliberately', 5,
    issue.priority && !/^(medium|none)$/i.test(issue.priority),
    'Priority is still the default. Set it on purpose.');

  const ctxLinks = (issue.links || []).filter(l => !/block/i.test(l.type)).length + (issue.remoteLinkCount || 0);
  add('context', 'Linked context (docs, designs, related issues)', 10, ctxLinks > 0 || /https?:\/\//.test(desc),
    'Link the spec, Confluence page, design or related issue so nobody has to hunt for context.');

  const openBlockers = (issue.links || []).filter(l => /block/i.test(l.type) && l.direction === 'inward' && !l.resolved);
  add('blockers', 'No unresolved blockers', 10, openBlockers.length === 0,
    `Blocked by ${openBlockers.map(b => b.key).join(', ')}. Resolve or re-plan before starting.`);

  if (/story/i.test(issue.typeName || '') && (issue.estimate || 0) >= 13) {
    add('size', 'Small enough for one sprint', 5, (issue.subtaskCount || 0) > 0,
      `Estimated at ${issue.estimate}. Split into smaller stories or sub-tasks.`);
  }

  const total = checks.reduce((s, c) => s + c.weight, 0);
  const got = checks.filter(c => c.pass).reduce((s, c) => s + c.weight, 0);
  const score = Math.round((got / total) * 100);
  let verdict = score >= 85 ? 'Ready' : score >= 60 ? 'Almost ready' : 'Not ready';
  if (verdict === 'Ready' && openBlockers.length) verdict = 'Almost ready'; // never ready while blocked
  const missing = checks.filter(c => !c.pass).sort((a, b) => b.weight - a.weight);
  return { key: issue.key, summary, score, verdict, checks, missing, openBlockers: openBlockers.map(b => b.key) };
}

export function acTemplate(issue) {
  if (/bug/i.test(issue.typeName || '')) {
    return 'Steps to reproduce\n1. \n2. \n\nExpected\n\nActual\n\nAcceptance criteria\n- [ ] The bug no longer reproduces with the steps above\n- [ ] A regression test covers it';
  }
  return 'Acceptance criteria\n- Given <starting state>, when <user action>, then <observable result>\n- Given <edge case>, when <action>, then <result>\n- [ ] Tests added\n- [ ] Docs / release notes updated';
}

export function summarizeProject(results) {
  const n = results.length;
  const ready = results.filter(r => r.verdict === 'Ready').length;
  const avg = n ? Math.round(results.reduce((s, r) => s + r.score, 0) / n) : 0;
  const gapCounts = {};
  results.forEach(r => r.missing.forEach(m => { gapCounts[m.label] = (gapCounts[m.label] || 0) + 1; }));
  const topGaps = Object.entries(gapCounts).sort((a, b) => b[1] - a[1]).slice(0, 3)
    .map(([label, count]) => ({ label, count }));
  return { total: n, ready, average: avg, topGaps };
}
