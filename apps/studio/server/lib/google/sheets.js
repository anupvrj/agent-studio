// Sheets: read rows and add one row at the end.
import { HttpError } from '../util.js';
import * as auth from './auth.js';
import { endpoints } from './config.js';
import { getJson, idOk } from './http.js';

/** Accepts a sheet's id or its web address. */
export const sheetId = (v) => idOk(/^https:\/\/docs\.google\.com\/spreadsheets\/d\/([\w-]+)/.exec(String(v || ''))?.[1] || v, 'sheet id or address');
const range = (v) => { const s = String(v || '').trim(); if (!s || s.length > 200 || /[\x00-\x1f]/.test(s)) throw new HttpError(400, 'Name the sheet tab or range, for example "Ideas" or "Ideas!A1:D50".'); return s; };
const values = (id, r) => `${endpoints().sheets}/${sheetId(id)}/values/${encodeURIComponent(r)}`;

export async function rows({ sheet, range: r, max } = {}) {
  auth.need('sheets', 'read');
  const n = Math.min(Math.max(parseInt(max, 10) || 200, 1), 1000);
  const v = (await getJson('sheets', values(sheet, range(r)), { query: { majorDimension: 'ROWS' } })).values || [];
  return { rows: v.slice(0, n).map((row) => row.map((c) => String(c).slice(0, 5000))), more: Math.max(0, v.length - n) };
}
export const allRows = async (sheet, tab) => { auth.need('sheets', 'read'); return (await getJson('sheets', values(sheet, range(tab)), { query: { majorDimension: 'ROWS' } })).values || []; };
export async function appendRow({ sheet, tab, values: cells }) {
  auth.need('sheets', 'write');
  if (!Array.isArray(cells) || !cells.length || cells.length > 100) throw new HttpError(400, 'Give the row as a list of 1 to 100 cells.');
  const row = cells.map((c) => (typeof c === 'number' || typeof c === 'boolean' ? c : String(c ?? '').slice(0, 20000)));
  // RAW: a cell that starts with "=" stays text, so a row can never bring in a formula.
  const r = await getJson('sheets', `${values(sheet, range(tab))}:append`, { method: 'POST', query: { valueInputOption: 'RAW', insertDataOption: 'INSERT_ROWS' }, json: { majorDimension: 'ROWS', values: [row] } });
  return { added: r.updates?.updatedRange || true };
}
