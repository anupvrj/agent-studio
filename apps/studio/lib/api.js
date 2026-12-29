async function req(method, url, body, ms = 30000) {
  // Never leave a button spinning forever: if the Studio restarts mid-request, give up after 30 s and say so.
  const ctl = new AbortController();
  const timer = setTimeout(() => ctl.abort(), ms);
  let res;
  try {
    res = await fetch(url, {
      method,
      signal: ctl.signal,
      headers: body ? { 'content-type': 'application/json' } : undefined,
      body: body ? JSON.stringify(body) : undefined,
    });
  } catch (e) {
    throw new Error(e.name === 'AbortError' ? 'The Studio did not answer in time. Your text is still here; press send again.' : 'Could not reach the Studio. It may be restarting; press send again in a few seconds.');
  } finally { clearTimeout(timer); }
  const data = await res.json().catch(() => ({}));
  // Signed out of the AI provider: the app shell switches to the full-page sign-in screen.
  if (res.status === 401 && data.signedOut && typeof window !== 'undefined') window.dispatchEvent(new CustomEvent('studio:signed-out', { detail: data }));
  // `data` carries what the server adds to a refusal, for example { needsStop: true }.
  if (!res.ok) throw Object.assign(new Error(data.error || `${res.status} ${res.statusText}`), { status: res.status, data });
  return data;
}
export const api = {
  get: (u) => req('GET', u),
  /** `ms`: how long to wait, for the few calls where an AI writes the answer. */
  post: (u, b = {}, ms) => req('POST', u, b, ms),
  put: (u, b = {}) => req('PUT', u, b),
  patch: (u, b = {}) => req('PATCH', u, b),
  del: (u) => req('DELETE', u),
};
export const qs = (o) => new URLSearchParams(o).toString();

/** Read browser File objects as { path, base64 } for upload. */
export async function filesToPayload(fileList) {
  const out = [];
  for (const f of fileList) {
    const buf = await f.arrayBuffer();
    let bin = '';
    const bytes = new Uint8Array(buf);
    for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
    out.push({ path: f.webkitRelativePath || f.name, name: f.name, base64: btoa(bin) });
  }
  return out;
}
