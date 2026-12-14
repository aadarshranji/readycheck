import React, { useEffect, useState } from 'react';
import ForgeReconciler, {
  Stack, Inline, Heading, Text, Strong, Lozenge, ProgressBar, Button, SectionMessage, Spinner,
} from '@forge/react';
import { invoke } from '@forge/bridge';

const tone = v => (v === 'Ready' ? 'success' : v === 'Almost ready' ? 'moved' : 'removed');

const App = () => {
  const [data, setData] = useState(null);
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(false);

  const load = () => invoke('getIssueReadiness').then(setData).catch(e => setError(e.message || String(e)));
  useEffect(() => { load(); }, []);

  if (error) return <SectionMessage appearance="error"><Text>{error}</Text></SectionMessage>;
  if (!data) return <Spinner label="Checking readiness" />;

  const needsAC = data.missing.some(m => m.id === 'acceptance');
  const addTemplate = async () => {
    setBusy(true);
    try { setData(await invoke('addTemplate')); } catch (e) { setError(e.message || String(e)); }
    setBusy(false);
  };

  return (
    <Stack space="space.200">
      <Inline space="space.100" alignBlock="center">
        <Heading as="h3">{data.score}/100</Heading>
        <Lozenge appearance={tone(data.verdict)} isBold>{data.verdict}</Lozenge>
      </Inline>
      <ProgressBar value={data.score / 100} appearance={data.verdict === 'Ready' ? 'success' : 'default'} />
      {data.missing.length === 0 ? (
        <SectionMessage appearance="success"><Text>Good to start. Everything the team needs is here.</Text></SectionMessage>
      ) : (
        <Stack space="space.100">
          <Text><Strong>Fix before starting:</Strong></Text>
          {data.missing.map(m => (
            <Stack key={m.id} space="space.025">
              <Text>✗ <Strong>{m.label}</Strong></Text>
              <Text>{m.fix}</Text>
            </Stack>
          ))}
        </Stack>
      )}
      <Stack space="space.050">
        {data.checks.filter(c => c.pass).map(c => <Text key={c.id}>✓ {c.label}</Text>)}
      </Stack>
      <Inline space="space.100">
        {needsAC && (
          <Button appearance="primary" isDisabled={busy} onClick={addTemplate}>
            {data.typeName && /bug/i.test(data.typeName) ? 'Add repro template' : 'Add AC template'}
          </Button>
        )}
        <Button onClick={() => { setData(null); load(); }}>Re-check</Button>
      </Inline>
    </Stack>
  );
};

ForgeReconciler.render(<React.StrictMode><App /></React.StrictMode>);
