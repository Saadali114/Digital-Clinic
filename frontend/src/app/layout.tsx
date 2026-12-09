import type { Metadata, Viewport } from 'next';
import '@/styles/globals.css';
import { Header } from '@/components/layout/Header';
import { Footer } from '@/components/layout/Footer';

const SITE_URL = process.env.NEXT_PUBLIC_SITE_URL || 'http://localhost:3000';

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: {
    default: 'MediConnect — AI-Powered Digital Clinic Platform',
    template: '%s | MediConnect',
  },
  description:
    'MediConnect connects patients and verified healthcare providers through specialist discovery, appointment scheduling, encrypted WebRTC consultations, medical reference libraries, and safety-first AI triage.',
  openGraph: {
    type: 'website',
    siteName: 'MediConnect',
    title: 'MediConnect — AI-Powered Digital Clinic Platform',
    description:
      'Verified doctors, real-time scheduling, online video consultations, and reviewed medical libraries.',
  },
};

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  themeColor: '#0f766e',
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      <body>
        <a href="#main-content" className="skip-link">
          Skip to main content
        </a>
        <Header />
        <main id="main-content" className="main-content">
          {children}
        </main>
        <Footer />
      </body>
    </html>
  );
}
