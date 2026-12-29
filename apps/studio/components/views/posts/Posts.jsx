'use client';
import React, { Suspense } from 'react';
import { Page } from '@/components/kit';
import { useQuery } from '@/lib/live';
import YourPosts from './YourPosts';
import LessonsInUse from './LessonsInUse';

export default function Posts() { return <Suspense fallback={null}><Views /></Suspense>; }

/** Two views of one page: how the posts do, and the lessons they gave (/posts?view=lessons). */
function Views() {
  const [q, set] = useQuery({ view: 'posts', channel: '', days: '180', from: '', to: '' });
  return <Page>{q.view === 'lessons' ? <LessonsInUse back={() => set({ view: 'posts' }, { push: true })} /> : <YourPosts q={q} set={set} />}</Page>;
}
