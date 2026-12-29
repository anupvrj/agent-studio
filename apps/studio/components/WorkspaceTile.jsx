import React from 'react';
import { Briefcase, Camera, GraduationCap, Heart, Store, UserRound } from 'lucide-react';

const LOOK = { person: [UserRound, '#5b5bd6', '#ebebfb', 'Person'], briefcase: [Briefcase, '#0f6f68', '#dff1ef', 'Briefcase'], store: [Store, '#a34a12', '#fbeadf', 'Shop'], heart: [Heart, '#a3286a', '#fae4ef', 'Heart'], cap: [GraduationCap, '#1b45d7', '#e9effd', 'School'], camera: [Camera, '#4a5368', '#eceff5', 'Camera'] };
export const PICTURES = Object.entries(LOOK).map(([id, l]) => ({ id, label: l[3] }));
/** The picture of a workspace. Decorative: its name is always next to it, or on the button around it. */
export function WorkspaceTile({ icon, size = 28 }) {
  const [Icon, color, back] = LOOK[icon] || LOOK.briefcase;
  return <span aria-hidden style={{ display: 'inline-flex', alignItems: 'center', justifyContent: 'center', flex: 'none', width: size, height: size, borderRadius: size > 30 ? 8 : 6, background: back, color }}><Icon size={Math.round(size * 0.56)} strokeWidth={2} /></span>;
}
