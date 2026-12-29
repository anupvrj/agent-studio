'use client';
import React, { useEffect, useState } from 'react';
import { ChartNoAxesColumn } from 'lucide-react';
import { Button, Empty, ErrorState, PageHead, Skeleton, Switch, useApi, useToast } from '@/components/kit';
import { api } from '@/lib/api';
import z from '../zernio/Zernio.module.css';
import s from './Lessons.module.css';

const LEVEL = { strong: 'Strong', early: 'Early', 'no longer': 'No longer true' };

/** The rules the user's own reels gave, each with its proof and a switch. */
export default function LessonsInUse({ back }) {
  const list = useApi('/api/lessons'); const toast = useToast(); const [rows, setRows] = useState(null); useEffect(() => { if (list.data) setRows(list.data.lessons); }, [list.data]);
  const turn = async (id, on) => { const was = rows; setRows(rows.map((x) => (x.id === id ? { ...x, on } : x))); try { setRows((await api.put(`/api/lessons/${id}`, { on })).lessons); } catch (e) { setRows(was); toast(e.message, 'error'); } };
  const head = <PageHead title="Lessons in use" sub="Checked against every new script and storyboard" actions={<Button onClick={back}>Back to your posts</Button>} />;
  if (!rows) return <>{head}{list.error ? <ErrorState title="The lessons did not load" error={list.error} onRetry={list.reload} /> : <Skeleton rows={5} />}</>;
  if (!rows.length) return <>{head}<Empty icon={ChartNoAxesColumn} title="No lessons yet" text="They come from the numbers of your own reels. Open Your posts first." action={<Button kind="primary" onClick={back}>Open your posts</Button>} /></>;
  return (
    <>
      {head}
      <ul className={s.rules}>
        {rows.map((x) => (
          <li key={x.id} className={x.on ? '' : s.off}>
            <div><b>{x.title}</b><span>{x.text}</span></div>
            <span className={s.reels}>{x.reels} reel{x.reels === 1 ? '' : 's'}</span>
            <span className={s.level}><span className={`${s.pill} ${x.level === 'strong' ? s.ready : s.wait}`}>{LEVEL[x.level]}</span></span>
            <Switch checked={x.on} label={x.title} onChange={(on) => turn(x.id, on)} />
          </li>))}
      </ul>
      <p className={z.note}>Strong means many of your reels agree. Early means only a few do yet.{rows.some((x) => x.level === 'no longer') && ' A lesson that is no longer true is not used.'}</p>
    </>
  );
}
