import { notFound } from 'next/navigation';
import StepView from '@/components/views/project/StepView';
import Results from '@/components/views/project/Results';
import { PROJECT_STEPS } from '@/lib/project';

const NAMES = { ...Object.fromEntries(PROJECT_STEPS), details: 'Details', results: 'Results' };
const known = (step) => (Object.hasOwn(NAMES, step) ? NAMES[step] : null);
export async function generateMetadata({ params }) { return { title: known((await params).step) || 'Page not found' }; }
export default async function Page({ params }) { const { step } = await params; if (!known(step)) notFound(); return step === 'results' ? <Results /> : <StepView step={step} />; }
