import React, { useEffect, useState } from 'react';
import ForgeReconciler, {
  Stack, Inline, Heading, Text, Strong, Lozenge, DynamicTable, SectionMessage, Spinner, Link, Box, xcss,
} from '@forge/react';
import { invoke } from '@forge/bridge';

const tone = v => (v === 'Ready' ? 'success' : v === 'Almost ready' ? 'moved' : 'removed');
const card = xcss({ padding: 'space.200', borderRadius: 'border.radius', backgroundColor: 'elevation.surface.sunken' });

const Stat = ({ label, value }) => (
  <Box xcss={card}><Stack space="space.050"><Text>{label}</Text><Heading as="h2">{value}</Heading></Stack></Box>
);

const App = () => {
  const [data, setData] = useState(null);
  const [error, setError] = useState(null);
  useEffect(() => { invoke('getProjectReadiness').then(setData).catch(e => setError(e.message || String(e))); }, []);
  if (error) return <SectionMessage appearance="error"><Text>{error}</Text></SectionMessage>;
  if (!data) return <Spinner label="Scoring open issues" />;
  const s = data.summary;

  const rows = data.results.map(r => ({
    key: r.key,
    cells: [
      { key: 'k', content: <Link href={`/browse/${r.key}`}>{r.key}</Link> },
      { key: 's', content: r.summary },
      { key: 'score', content: String(r.score) },
      { key: 'v', content: <Lozenge appearance={tone(r.verdict)}>{r.verdict}</Lozenge> },
      { key: 'g', content: r.missing[0] ? r.missing[0].label : '—' },
    ],
  }));

  return (
    <Stack space="space.300">
      <Heading as="h2">Backlog readiness for {data.projectKey}</Heading>
      <Inline space="space.200">
        <Stat label="Open issues" value={String(s.total)} />
        <Stat label="Ready to start" value={`${s.ready}/${s.total}`} />
        <Stat label="Average readiness" value={`${s.average}/100`} />
      </Inline>
      {s.topGaps.length > 0 && (
        <SectionMessage appearance="warning" title="Most common gaps">
          {s.topGaps.map(g => <Text key={g.label}><Strong>{g.count}</Strong> issues: {g.label}</Text>)}
        </SectionMessage>
      )}
      <DynamicTable
        head={{ cells: [
          { key: 'k', content: 'Issue' }, { key: 's', content: 'Summary' }, { key: 'score', content: 'Score', isSortable: true },
          { key: 'v', content: 'Verdict' }, { key: 'g', content: 'Biggest gap' } ] }}
        rows={rows}
        rowsPerPage={20}
        emptyView="No open issues. Nice."
      />
    </Stack>
  );
};

ForgeReconciler.render(<React.StrictMode><App /></React.StrictMode>);
