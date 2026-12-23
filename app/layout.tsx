import type { Metadata, Viewport } from 'next';
import { Instrument_Sans, Inter } from 'next/font/google';
import { Toaster } from 'sonner';

import './globals.css';

const instrumentSans = Instrument_Sans({
  subsets: ['latin'],
  weight: 'variable',
  variable: '--font-instrument-sans',
  display: 'swap',
});

const inter = Inter({
  subsets: ['latin'],
  weight: 'variable',
  variable: '--font-inter',
  display: 'swap',
});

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
    <html lang="en" className={`${instrumentSans.variable} ${inter.variable}`}>
      <body>
        {children}
        <Toaster position="top-center" richColors closeButton />
      </body>
    </html>
  );
}
