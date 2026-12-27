import { readdirSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { parse } from 'yaml';

const dir = '.github/workflows';

describe.each(readdirSync(dir))('%s', (name) => {
  const text = readFileSync(`${dir}/${name}`, 'utf8');
  const workflow = parse(text);
  const jobs = Object.values(workflow.jobs) as { permissions?: object; steps: { uses?: string; run?: string }[] }[];

  it('pins every action to a commit', () => {
    for (const step of jobs.flatMap((job) => job.steps)) {
      if (step.uses) expect(step.uses).toMatch(/^[\w-]+\/[\w-]+@[0-9a-f]{40}$/);
    }
  });

  it('never puts expressions into shell commands', () => {
    for (const step of jobs.flatMap((job) => job.steps)) expect(step.run ?? '').not.toContain('${{');
  });

  it('avoids pull_request_target and has read-only defaults', () => {
    expect(Object.keys(workflow.on)).not.toContain('pull_request_target');
    expect([{}, { contents: 'read' }]).toContainEqual(workflow.permissions);
  });
});
