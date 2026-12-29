'use client';
import React, { useState } from 'react';
import { Button } from './Button';
import s from './Table.module.css';

const PAGE = 100;
const skip = 'a, button, input, select, textarea, label, [role="combobox"], [role="switch"], [data-overlay]';

/**
 * <Table label="Projects" rows={projects} onRow={(r) => open(r.id)}
 *   columns={[{ key: 'name', label: 'Project', render: (r) => <b>{r.name}</b> }, { key: 'updated', label: 'Updated', width: 140 }, { key: 'go', label: 'Actions', hideLabel: true, align: 'right', render }]} />
 * On a phone each row becomes a card and the column label sits next to the value. The first column opens the row with the keyboard.
 * `card: 'plain'` on a column drops its label on phones. Over 100 rows, "Show more" adds the next 100.
 */
export function Table({ columns, rows = [], onRow, rowKey = (r, i) => r.id ?? i, label, empty = null, rowLabel }) {
  const [n, setN] = useState(PAGE);
  if (!rows.length && empty) return empty;
  return (
    <div className={s.wrap}>
      <table className={s.table}>
        {label && <caption className="sr-only">{label}</caption>}
        <thead><tr>{columns.map((c) => <th key={c.key} scope="col" style={{ width: c.width, textAlign: c.align }}>{c.hideLabel ? <span className="sr-only">{c.label}</span> : c.label}</th>)}</tr></thead>
        <tbody>
          {rows.slice(0, n).map((r, i) => (
            <tr key={rowKey(r, i)} className={onRow ? s.press : ''} onClick={onRow ? (e) => { if (e.currentTarget.contains(e.target) && !e.target.closest(skip) && !window.getSelection()?.toString()) onRow(r); } : undefined}>
              {columns.map((c, j) => {
                const v = c.render ? c.render(r, i) : r[c.key];
                return (
                  <td key={c.key} data-label={c.hideLabel || c.card === 'plain' || j === 0 ? undefined : c.label} style={{ textAlign: c.align }}>
                    {onRow && j === 0 ? <button type="button" className={s.open} aria-label={rowLabel?.(r)} onClick={() => onRow(r)}>{v}</button> : v}
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
      {rows.length > n && <div className={s.more}><span>Showing {n} of {rows.length}</span><Button size="sm" onClick={() => setN(n + PAGE)}>Show more</Button></div>}
    </div>
  );
}
