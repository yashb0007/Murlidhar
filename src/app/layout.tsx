import type { Metadata, Viewport } from 'next';
import { Inter, JetBrains_Mono, Space_Grotesk } from 'next/font/google';
import { MurlidharProvider } from '@/frontend/state/murlidhar-store';
import { ApiErrorBanner } from '@/frontend/components/ApiErrorBanner';
import './globals.css';

const spaceGrotesk = Space_Grotesk({
  subsets: ['latin'],
  weight: ['500', '600', '700'],
  variable: '--font-space-grotesk',
});

const inter = Inter({
  subsets: ['latin'],
  weight: ['400', '500', '600'],
  variable: '--font-inter',
});

const jetbrainsMono = JetBrains_Mono({
  subsets: ['latin'],
  weight: ['500'],
  variable: '--font-jetbrains-mono',
});

export const metadata: Metadata = {
  title: 'Murlidhar Taste Of Indore — Shuddh Bhi.. Swaad Bhi..',
  description:
    'QR ordering, 30-minute counter tokens, offline Cash/UPI approval, and 5-stamp loyalty for Murlidhar Taste Of Indore, Pune.',
};

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  themeColor: '#C2410C',
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      className={`${spaceGrotesk.variable} ${inter.variable} ${jetbrainsMono.variable}`}
    >
      <body className="bg-surface-2 text-ink antialiased font-body">
        <MurlidharProvider>
          {children}
          <ApiErrorBanner />
        </MurlidharProvider>
      </body>
    </html>
  );
}
