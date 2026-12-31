import type { Metadata, Viewport } from 'next';
import { MurlidharProvider } from '@/frontend/state/murlidhar-store';
import { ApiErrorBanner } from '@/frontend/components/ApiErrorBanner';
import './globals.css';

export const metadata: Metadata = {
  title: 'Murlidhar Taste Of Indore — Shuddh Bhi.. Swaad Bhi..',
  description:
    'Order Indori poha, kachori and thalis from Murlidhar Taste Of Indore, Pune. Pay by cash or UPI at the counter.',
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
    <html lang="en">
      <body className="bg-surface-2 text-ink antialiased font-body">
        <MurlidharProvider>
          {children}
          <ApiErrorBanner />
        </MurlidharProvider>
      </body>
    </html>
  );
}
