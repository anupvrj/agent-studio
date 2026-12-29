import { Button, Empty, Page } from '@/components/kit';
export default function NotFound() { return <Page><Empty title="Page not found" text="This address does not exist in the Studio." action={<Button href="/">Go to Home</Button>} /></Page>; }
