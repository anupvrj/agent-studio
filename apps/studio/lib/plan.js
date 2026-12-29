'use client';
import { useSyncExternalStore } from 'react';

// The plan's name, from the sign-in check that runs every minute.
let plan = ''; const watchers = new Set();
export function setPlan(p) { if ((p || '') !== plan) { plan = p || ''; watchers.forEach((f) => f()); } }
export const usePlan = () => useSyncExternalStore((f) => { watchers.add(f); return () => watchers.delete(f); }, () => plan, () => '');
