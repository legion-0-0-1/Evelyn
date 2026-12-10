import type { Metadata, Viewport } from 'next';
import { Outfit, Newsreader } from 'next/font/google';
import './globals.css';

const outfit = Outfit({ subsets: ['latin'], variable: '--font-outfit', display: 'swap' });
const newsreader = Newsreader({ subsets: ['latin'], style: ['italic', 'normal'], variable: '--font-newsreader', display: 'swap' });

export const metadata: Metadata = {
  title: 'Evelyn',
  description: 'Everyday Virtual Executive for Lists & Your Nudges',
  icons: {
    icon: '/evelyn.jpg',
    apple: '/evelyn.jpg',
  },
};

export const viewport: Viewport = {
  themeColor: '#06080d',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${outfit.variable} ${newsreader.variable}`}>
      <body>{children}</body>
    </html>
  );
}
