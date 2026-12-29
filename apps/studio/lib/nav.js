// Lets non-component code navigate with the Next.js router (set by the app shell).
export const nav = { push: (href) => { window.location.assign(href); } };
export const go = (...parts) => nav.push(`/${parts.filter((x) => x !== undefined && x !== null && x !== '').map((p) => encodeURIComponent(p)).join('/')}`);
