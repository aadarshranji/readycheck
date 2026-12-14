import api, { route } from '@forge/api';
import { adfToText } from './scoring';

const FIELDS = ['summary', 'description', 'issuetype', 'status', 'assignee', 'priority', 'labels',
  'components', 'issuelinks', 'subtasks', 'timeoriginalestimate'];

let estimateFieldCache = null;
async function estimateFieldId(req) {
  if (estimateFieldCache !== null) return estimateFieldCache;
  const res = await req(route`/rest/api/3/field`);
  if (!res.ok) return (estimateFieldCache = '');
  const fields = await res.json();
  const f = fields.find(x => /story point estimate/i.test(x.name)) || fields.find(x => /story points?/i.test(x.name));
  return (estimateFieldCache = f ? f.id : '');
}

function normalize(raw, spField, remoteLinkCount = 0) {
  const f = raw.fields || {};
  const sp = spField ? f[spField] : null;
  const est = typeof sp === 'number' ? sp : (f.timeoriginalestimate ? f.timeoriginalestimate / 3600 : null);
  const links = (f.issuelinks || []).map(l => {
    const other = l.inwardIssue || l.outwardIssue || {};
    return {
      type: l.type?.name || '',
      direction: l.inwardIssue ? 'inward' : 'outward',
      key: other.key,
      resolved: other.fields?.status?.statusCategory?.key === 'done',
    };
  });
  return {
    key: raw.key,
    summary: f.summary,
    descriptionText: adfToText(f.description),
    typeName: f.issuetype?.name,
    statusCategory: f.status?.statusCategory?.key,
    assignee: f.assignee?.displayName || null,
    priority: f.priority?.name || null,
    estimate: est,
    labels: f.labels || [],
    components: (f.components || []).map(c => c.name),
    links,
    remoteLinkCount,
    subtaskCount: (f.subtasks || []).length,
    // false when the site has no story point field and no original estimate set anywhere
    estimateSupported: !!spField || f.timeoriginalestimate !== undefined && f.timeoriginalestimate !== null,
  };
}

const asUser = (...a) => api.asUser().requestJira(...a);

export async function fetchIssue(issueKey) {
  const sp = await estimateFieldId(asUser);
  const fields = [...FIELDS, sp].filter(Boolean).join(',');
  const res = await asUser(route`/rest/api/3/issue/${issueKey}?fields=${fields}`);
  if (!res.ok) throw new Error(`Could not read ${issueKey} (${res.status})`);
  const raw = await res.json();
  let remote = 0;
  const rl = await asUser(route`/rest/api/3/issue/${issueKey}/remotelink`);
  if (rl.ok) remote = (await rl.json()).length;
  return { issue: normalize(raw, sp, remote), rawDescription: raw.fields?.description };
}

export async function fetchOpenIssues(projectKey, max = 50) {
  const sp = await estimateFieldId(asUser);
  const res = await asUser(route`/rest/api/3/search/jql`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
    body: JSON.stringify({
      jql: `project = "${projectKey}" AND statusCategory != Done ORDER BY rank ASC`,
      fields: [...FIELDS, sp].filter(Boolean),
      maxResults: max,
    }),
  });
  if (!res.ok) throw new Error(`Could not search ${projectKey} (${res.status})`);
  const data = await res.json();
  return (data.issues || []).map(i => normalize(i, sp));
}

export async function appendToDescription(issueKey, existingAdf, text) {
  const lines = text.split('\n');
  const blocks = lines.map(line => line.trim()
    ? { type: 'paragraph', content: [{ type: 'text', text: line }] }
    : { type: 'paragraph', content: [] });
  if (lines[0]) blocks[0] = { type: 'heading', attrs: { level: 3 }, content: [{ type: 'text', text: lines[0] }] };
  const doc = existingAdf && existingAdf.type === 'doc'
    ? { ...existingAdf, content: [...(existingAdf.content || []), ...blocks] }
    : { type: 'doc', version: 1, content: blocks };
  const res = await asUser(route`/rest/api/3/issue/${issueKey}`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ fields: { description: doc } }),
  });
  if (!res.ok) throw new Error(`Could not update ${issueKey} (${res.status})`);
}
