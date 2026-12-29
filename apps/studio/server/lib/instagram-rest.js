// Instagram through the official Instagram API (Instagram Login), with the user's own long-lived access token.
// Read-only on purpose: profile, posts, insights and comments. Posting stays a draft (publisher stage / Zoho Social)
// until the user says go, so there is no publish tool here.
const API = 'https://graph.instagram.com/v23.0';
const S = (props, required = []) => ({ type: 'object', properties: props, required });
export const tools = [
  { name: 'get_profile', description: 'Your Instagram account: username, followers, follows, post count.', inputSchema: S({}) },
  { name: 'get_recent_media', description: 'Your latest posts and reels with caption, type, link, likes, comments and time.', inputSchema: S({ limit: { type: 'number', description: '1-50, default 12' } }) },
  { name: 'get_media_insights', description: 'Insights for one post or reel: views, reach, saves, shares, likes, comments, total interactions.', inputSchema: S({ media_id: { type: 'string' } }, ['media_id']) },
  { name: 'get_account_insights', description: 'Account insights for a period: reach, views, accounts engaged, total interactions, follows.', inputSchema: S({ period: { type: 'string', enum: ['day', 'week', 'days_28'] } }) },
  { name: 'get_comments', description: 'Comments on one post or reel.', inputSchema: S({ media_id: { type: 'string' } }, ['media_id']) },
];
export function client(token) {
  const get = async (p, q = {}) => {
    const u = new URL(API + p); for (const [k, v] of Object.entries(q)) u.searchParams.set(k, v);
    const r = await fetch(u, { headers: { Authorization: `Bearer ${token}` }, signal: AbortSignal.timeout(30000) });
    const t = await r.text();
    if (!r.ok) throw new Error(`Instagram ${r.status}: ${t.slice(0, 300)}`);
    return t;
  };
  const run = (name, a) => {
    switch (name) {
      case 'get_profile': return get('/me', { fields: 'user_id,username,name,account_type,followers_count,follows_count,media_count' });
      case 'get_recent_media': return get('/me/media', { fields: 'id,caption,media_type,media_product_type,permalink,timestamp,like_count,comments_count', limit: String(Math.min(Math.max(Number(a.limit) || 12, 1), 50)) });
      case 'get_media_insights': return get(`/${encodeURIComponent(a.media_id)}/insights`, { metric: 'views,reach,saved,shares,likes,comments,total_interactions' });
      case 'get_account_insights': return get('/me/insights', { metric: 'reach,views,accounts_engaged,total_interactions,follows_and_unfollows', period: a.period === 'day' ? 'day' : 'day', metric_type: 'total_value', ...(a.period && a.period !== 'day' ? { since: String(Math.floor(Date.now() / 1000) - (a.period === 'week' ? 7 : 28) * 86400), until: String(Math.floor(Date.now() / 1000)) } : {}) });
      case 'get_comments': return get(`/${encodeURIComponent(a.media_id)}/comments`, { fields: 'id,text,username,timestamp,like_count' });
      default: throw new Error(`Unknown Instagram tool ${name}`);
    }
  };
  return {
    listTools: async () => ({ tools }),
    callTool: async ({ name, arguments: a }) => { try { return { content: [{ type: 'text', text: await run(name, a || {}) }] }; } catch (e) { return { isError: true, content: [{ type: 'text', text: e.message }] }; } },
    close: async () => {},
  };
}
