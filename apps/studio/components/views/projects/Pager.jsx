import React from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { Button } from '@/components/kit';
import s from './Pager.module.css';

/** "31 to 60 of 500", with Previous and Next. Shows nothing when all fits on one page. */
export default function Pager({ page, pages, limit, total, onPage, what = 'rows' }) {
  if (!pages || pages < 2) return null;
  return (
    <nav className={s.pager} aria-label="Pages">
      <span role="status">{(page - 1) * limit + 1} to {Math.min(total, page * limit)} of {total.toLocaleString('en-US')} {what}</span>
      <Button size="sm" icon={ChevronLeft} disabled={page <= 1} onClick={() => onPage(page - 1)}>Previous</Button>
      <Button size="sm" iconEnd={ChevronRight} disabled={page >= pages} onClick={() => onPage(page + 1)}>Next</Button>
    </nav>
  );
}
