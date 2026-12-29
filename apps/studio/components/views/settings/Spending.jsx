'use client';
import React from 'react';
import Link from 'next/link';
import { Card, Row, Select, Switch } from '@/components/kit';
import { CHOICE, permissionOptions } from './Permissions';
import PickNumber from './Pick';
import s from './Settings.module.css';

const usd = (n) => `$${Number(n).toFixed(2)}`; const credits = (n) => `${n.toLocaleString('en-US')} credits`;
const USUAL = 1200; // what the voice step uses when nothing is chosen (steps/voice.mjs)

export default function Spending({ d, save }) {
  const limit = d.monthlyPaidUsd; const spent = d.paidThisMonthUsd || 0; const never = d.permissions.spend === 'never';
  const month = new Date().toLocaleDateString('en-GB', { month: 'long' });
  return (
    <>
      <Card band title="Paid AI models" className={`${s.group} ${s.wrap}`}>
        <Row title="Plans first"><Switch label="Plans first" checked={d.plansFirst} onChange={(plansFirst) => save({ plansFirst }, plansFirst ? 'Your plans come first.' : 'Plans first is off.')} /></Row>
        <Row title="Monthly limit for paid models" sub={never ? 'Paid models are off now, because paid credits are set to “Never”' : 'Steps on a paid model stop and ask you when it is reached'}>
          <PickNumber label="Monthly limit for paid models" value={limit} choices={[5, 10, 20, 50, 100]} words={usd} none="No limit" max={10000} step={0.01} hint="In US dollars for each month." onChange={(v) => save({ monthlyPaidUsd: v }, v === null ? 'There is no monthly limit.' : `The limit is ${usd(v)} a month.`)} /></Row>
        <Row title={`Used in ${month}`} sub={d.paidUnknown > 0 ? 'Some paid steps did not say what they cost, so the real sum is higher' : 'What steps on paid models cost, as far as the Studio knows'}>
          <span className={s.use}><span className={s.value}>{usd(spent)}{limit !== null && ` of ${usd(limit)}`}</span>{limit > 0 && <span className={s.bar} aria-hidden><i className={spent >= limit ? s.over : ''} style={{ width: `${Math.min(100, (spent / limit) * 100)}%` }} /></span>}</span></Row>
        <p className={s.foot}>A step that is already working is finished, so a month can end a little above the limit. See every step in <Link href="/activity">Activity</Link>.</p>
      </Card>
      <Card band title="Credits" className={`${s.group} ${s.wrap}`}>
        <Row title="Before using credits" sub="HeyGen, ElevenLabs, Higgsfield"><span className={s.pick}><Select width="100%" label="Before using credits" value={d.permissions.spend} options={permissionOptions(d.permissionInfo.spend)} onChange={(spend) => save({ permissions: { spend } }, `Paid credits: ${CHOICE[spend].toLowerCase()}.`)} /></span></Row>
        <Row title="Voice budget" sub="A longer script stops and asks you">
          <PickNumber label="Voice budget" value={d.voiceBudget} choices={[1500, 2000, 3000, 5000, 10000]} words={credits} none={credits(USUAL)} noneHint="The usual" min={1} max={10000000} hint="In ElevenLabs credits for each video. One letter is about one credit." onChange={(voiceBudget) => save({ voiceBudget }, `The voice budget is ${credits(voiceBudget ?? USUAL)}.`)} /></Row>
        <p className={s.foot}>The credits you have left are shown by HeyGen and ElevenLabs themselves. <Link href="/settings?tab=permissions">What “Ask me first” covers</Link></p>
      </Card>
    </>
  );
}
