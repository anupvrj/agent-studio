import '@fontsource/instrument-sans/400.css';
import '@fontsource/instrument-sans/500.css';
import '@fontsource/instrument-sans/600.css';
import '@fontsource/instrument-sans/700.css';
import Shell from '@/components/Shell';
import './globals.css';

export const metadata = {
  title: { default: 'Agent Studio', template: '%s · Agent Studio' },
  description: 'Make videos with AI agents, step by step, on your own computer.',
  icons: { icon: '/icon.svg' },
};

export default function RootLayout({ children }) {
  return (
    <html lang="en">
      <body><Shell>{children}</Shell></body>
    </html>
  );
}
