import type { Metadata, Viewport } from 'next';
import { Toaster } from 'sonner';

import './globals.css';

export const metadata: Metadata = {
  title: {
    default: 'cit.to — Calvin Institute of Technology',
    template: '%s · cit.to',
  },
  description:
    'Short links for Calvin Institute of Technology. Create, schedule and retire cit.to aliases from one dashboard.',
};

export const viewport: Viewport = {
  themeColor: '#800507',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>
        {children}
        <Toaster position="top-center" richColors closeButton />
      </body>
    </html>
  );
}
