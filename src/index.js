import Resolver from '@forge/resolver';
import { scoreIssue, acTemplate, summarizeProject } from './scoring';
import { fetchIssue, fetchOpenIssues, appendToDescription } from './jira';

const resolver = new Resolver();

resolver.define('getIssueReadiness', async ({ context }) => {
  const key = context.extension.issue.key;
  const { issue } = await fetchIssue(key);
  return { ...scoreIssue(issue), typeName: issue.typeName };
});

resolver.define('addTemplate', async ({ context }) => {
  const key = context.extension.issue.key;
  const { issue, rawDescription } = await fetchIssue(key);
  await appendToDescription(key, rawDescription, acTemplate(issue));
  const fresh = await fetchIssue(key);
  return { ...scoreIssue(fresh.issue), typeName: fresh.issue.typeName };
});

resolver.define('getProjectReadiness', async ({ context }) => {
  const key = context.extension.project.key;
  const issues = await fetchOpenIssues(key);
  const results = issues.map(scoreIssue).sort((a, b) => a.score - b.score);
  return { projectKey: key, summary: summarizeProject(results), results };
});

export const handler = resolver.getDefinitions();

// Rovo agent actions
function cleanKey(k) { return String(k || '').trim().toUpperCase(); }

export async function checkIssueAction(payload) {
  const key = cleanKey(payload.issueKey);
  const { issue } = await fetchIssue(key);
  const r = scoreIssue(issue);
  return {
    issue: r.key, summary: r.summary, score: r.score, verdict: r.verdict,
    missing: r.missing.map(m => ({ item: m.label, howToFix: m.fix })),
    suggestedTemplate: r.missing.some(m => m.id === 'acceptance') ? acTemplate(issue) : null,
  };
}

export async function checkProjectAction(payload) {
  const key = cleanKey(payload.projectKey);
  const results = (await fetchOpenIssues(key)).map(scoreIssue).sort((a, b) => a.score - b.score);
  return {
    project: key,
    overview: summarizeProject(results),
    leastReady: results.slice(0, 10).map(r => ({
      issue: r.key, summary: r.summary, score: r.score, verdict: r.verdict,
      topGap: r.missing[0]?.label || null,
    })),
  };
}
