// What an automation goes through, as small pictures: the apps it uses and the kind of work of each step.
import React from 'react';
import { AudioLines, Bot, Clapperboard, ChevronRight, Clock, FileText, Folder, Image, LayoutPanelTop, Mic, Music, Search, Send, Sparkles, Users, Video, Zap } from 'lucide-react';
import { AppLogo } from '@/components/kit';
import s from './Automations.module.css';

const WORK = [[/script/, FileText], [/hook|idea/, Sparkles], [/screen-writer|storyboard|scene|style|template/, LayoutPanelTop], [/research|analyst|breakdown|fetch/, Search], [/voice-over|transcribe/, Mic], [/mixer|audio/, AudioLines], [/bgm|sfx|music/, Music], [/thumbnail|asset/, Image], [/publish/, Send], [/video|render|cut|footage|editor/, Video]];
const agentIcon = (id) => WORK.find(([re]) => re.test(id || ''))?.[1] || Bot;

/** The pictures of one step: { logo } or { icon }. */
export function faceOf(st) {
  if (st.type === 'approval') return [{ key: 'approval', icon: Users }];
  if (st.type === 'workflow') return [{ key: 'workflow', icon: Clapperboard }];
  const apps = (st.apps || []).map((a) => ({ key: a.service || a.id, logo: a.service || a.id }));
  return apps.length ? apps : [{ key: `agent:${agentIcon(st.agent).displayName}`, icon: agentIcon(st.agent) }];
}
export const triggerFace = (t) => ({ gmail: { key: 'gmail', logo: 'gmail' }, sheet: { key: 'sheets', logo: 'sheets' }, folder: { key: 'folder', icon: Folder }, time: { key: 'time', icon: Clock } })[t?.type] || { key: 'none', icon: Zap };

export function Face({ f, size = 32 }) {
  if (f.logo) return <AppLogo id={f.logo} size={size} />;
  const I = f.icon; return <span className={s.face} style={{ width: size, height: size }} aria-hidden><I size={Math.round(size / 2)} strokeWidth={1.75} /></span>;
}

const MOST = 4;
/** The row of pictures in the list. It says nothing to a screen reader that the words beside it do not. */
export function ChainRow({ a }) {
  const all = [triggerFace(a.trigger), ...a.steps.filter((x) => x.type !== 'approval').flatMap(faceOf)].filter((f, i, l) => !i || f.key !== l[i - 1].key);
  const shown = all.length > MOST ? all.slice(0, MOST - 1) : all;
  return <span className={s.chain} aria-hidden>{shown.map((f, i) => <React.Fragment key={i}>{i > 0 && <ChevronRight size={14} strokeWidth={1.75} />}<Face f={f} /></React.Fragment>)}{all.length > shown.length && <small>+{all.length - shown.length}</small>}</span>;
}
