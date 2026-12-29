import React, { Suspense } from 'react';
import ProjectShell from '@/components/ProjectShell';
import Room from '@/components/views/project/Room';
export default async function Layout({ children, params }) { const { id } = await params; return <ProjectShell id={decodeURIComponent(id)}><Suspense><Room>{children}</Room></Suspense></ProjectShell>; }
