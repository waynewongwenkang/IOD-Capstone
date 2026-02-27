import type { Metadata } from 'next';
import './globals.css';

export const metadata: Metadata = {
  title: 'Patent Technology Evolution — Research Capstone',
  description:
    'Analytical prototype distinguishing sustained long-term technology growth from short-lived trends using early-stage patent signals.',
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
