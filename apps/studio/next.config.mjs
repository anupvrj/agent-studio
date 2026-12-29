// Old addresses keep working. A more exact rule comes first. The part after the "?" is carried over by Next.
const isNew = [{ type: 'query', key: 'new' }];
const view = (value) => [{ type: 'query', key: 'view', value }];
const moved = [
  ['/create', '/'], ['/create/:id', '/projects/:id'],
  ['/runs', '/new', isNew], ['/runs/:id', '/new', isNew], ['/runs', '/projects'], ['/runs/:id', '/projects/:id'],
  ['/schedules', '/automations'], ['/pipelines', '/workflows'], ['/pipelines/:id', '/workflows/:id'],
  ['/skills', '/agents?tab=skills'], ['/skills/import', '/agents?tab=skills&view=import'], ['/skills/upload', '/agents?tab=skills&view=upload'], ['/skills/:name', '/agents/skills/:name'],
  ['/rules', '/agents?tab=rules'], ['/rules/:name', '/agents?tab=rules'],
  ['/providers', '/ai-models?tab=connections'], ['/account', '/ai-models?tab=connections'], ['/models', '/ai-models?tab=steps'], ['/compare', '/ai-models?tab=compare'],
  ['/activity', '/posts', view('posts')], ['/activity', '/posts', view('lessons')],
  ['/setup', '/setup/computer'],
];

/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  // NEXT_DIST_DIR lets a new build go to a side folder while the live Studio keeps serving .next.
  distDir: process.env.NEXT_DIST_DIR || '.next',
  poweredByHeader: false,
  // The engine in server/ runs in the custom server process, not inside Next.
  outputFileTracingExcludes: { '*': ['server/**'] },
  // Not permanent: browsers would remember that for good, and this is a local address other apps use too.
  async redirects() { return moved.map(([source, destination, has]) => ({ source, destination, permanent: false, ...(has ? { has } : {}) })); },
};
export default nextConfig;
