export type SkillGroup = { name: string; items: string[] };
// Short on purpose: the resume PDF carries the full list.
export const skillGroups: SkillGroup[] = [
  { name: 'Frontend', items: ['TypeScript', 'React 18', 'Redux Toolkit', 'React Query', 'TanStack Table', 'React Native'] },
  { name: 'Backend', items: ['Node.js', 'Express', 'Spring Boot', 'PostgreSQL', 'MongoDB', 'SSO and OAuth 2.0'] },
  { name: 'Cloud and delivery', items: ['Google Cloud (Cloud Run, API Gateway)', 'Docker', 'GitHub Actions', 'Workload Identity Federation'] },
  { name: 'Reliability', items: ['Datadog RUM', 'Sentry', 'Playwright', 'Vitest', 'Jest'] },
  { name: 'AI engineering', items: ['Model Context Protocol', 'Claude Code', 'Cursor'] },
];
