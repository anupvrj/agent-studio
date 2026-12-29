// Figma through its REST API with the user's personal access token, so any AI provider's agents can use Figma via the
// Studio's tool gateway. The REST API reads files, renders images and handles comments; it cannot draw frames
// (only Figma's own MCP through Claude Code or a Figma plugin can write to the canvas).
const API = 'https://api.figma.com/v1';
const keyOf = (v) => { const s = String(v || '').trim(); const m = s.match(/figma\.com\/(?:file|design|proto|board)\/([A-Za-z0-9]+)/); return m ? m[1] : s; };
const nodeIds = (v) => (Array.isArray(v) ? v : String(v || '').split(',')).map((x) => String(x).trim().replace(/-/g, ':')).filter(Boolean).join(',');
const S = (props, required = []) => ({ type: 'object', properties: props, required });
const file = { type: 'string', description: 'Figma file key or full file URL' };

export const tools = [
  { name: 'get_me', description: 'The Figma account the token belongs to.', inputSchema: S({}) },
  { name: 'get_file', description: 'A Figma file: pages, frames and layers. Use depth 1-3 to keep it small.', inputSchema: S({ file, depth: { type: 'number' } }, ['file']) },
  { name: 'get_nodes', description: 'Specific nodes (frames, components) of a file by id, e.g. "12:34".', inputSchema: S({ file, ids: { type: 'string', description: 'Comma-separated node ids' } }, ['file', 'ids']) },
  { name: 'export_images', description: 'Render nodes to PNG, JPG, SVG or PDF. Returns download URLs.', inputSchema: S({ file, ids: { type: 'string' }, format: { type: 'string', enum: ['png', 'jpg', 'svg', 'pdf'] }, scale: { type: 'number' } }, ['file', 'ids']) },
  { name: 'get_components', description: 'Published components of a file.', inputSchema: S({ file }, ['file']) },
  { name: 'get_styles', description: 'Published styles (colours, text, effects) of a file.', inputSchema: S({ file }, ['file']) },
  { name: 'get_comments', description: 'Comments on a file.', inputSchema: S({ file }, ['file']) },
  { name: 'post_comment', description: 'Add a comment to a file.', inputSchema: S({ file, message: { type: 'string' } }, ['file', 'message']) },
  { name: 'get_team_projects', description: 'Projects of a team (team id from the team page URL).', inputSchema: S({ team_id: { type: 'string' } }, ['team_id']) },
  { name: 'get_project_files', description: 'Files in a project.', inputSchema: S({ project_id: { type: 'string' } }, ['project_id']) },
];

/** A minimal MCP-like client so the gateway can treat Figma REST like any other upstream app. */
export function client(token) {
  const req = async (p, init = {}) => {
    const r = await fetch(API + p, { ...init, headers: { 'X-Figma-Token': token, 'content-type': 'application/json', ...(init.headers || {}) }, signal: AbortSignal.timeout(60000) });
    const t = await r.text();
    if (!r.ok) throw new Error(`Figma ${r.status}: ${t.slice(0, 300)}`);
    return t;
  };
  const run = (name, a) => {
    const f = a.file && keyOf(a.file);
    switch (name) {
      case 'get_me': return req('/me');
      case 'get_file': return req(`/files/${f}?depth=${Math.min(Math.max(Number(a.depth) || 2, 1), 6)}`);
      case 'get_nodes': return req(`/files/${f}/nodes?ids=${encodeURIComponent(nodeIds(a.ids))}`);
      case 'export_images': return req(`/images/${f}?ids=${encodeURIComponent(nodeIds(a.ids))}&format=${a.format || 'png'}&scale=${Number(a.scale) || 2}`);
      case 'get_components': return req(`/files/${f}/components`);
      case 'get_styles': return req(`/files/${f}/styles`);
      case 'get_comments': return req(`/files/${f}/comments`);
      case 'post_comment': return req(`/files/${f}/comments`, { method: 'POST', body: JSON.stringify({ message: String(a.message) }) });
      case 'get_team_projects': return req(`/teams/${encodeURIComponent(a.team_id)}/projects`);
      case 'get_project_files': return req(`/projects/${encodeURIComponent(a.project_id)}/files`);
      default: throw new Error(`Unknown Figma tool ${name}`);
    }
  };
  return {
    listTools: async () => ({ tools }),
    callTool: async ({ name, arguments: a }) => {
      try { const t = await run(name, a || {}); return { content: [{ type: 'text', text: t.length > 60000 ? t.slice(0, 60000) + '\n…(cut; ask for a smaller depth or specific node ids)' : t }] }; }
      catch (e) { return { isError: true, content: [{ type: 'text', text: e.message }] }; }
    },
    close: async () => {},
  };
}
