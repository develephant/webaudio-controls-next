import Script from 'next/script';
import './globals.css';

export const metadata = {
  title: 'Ace Space',
  description: 'A cozy prompt-led audio studio powered by ACE-Step',
  manifest: '/manifest.json',
  themeColor: '#22d3ee',
  appleWebApp: {
    capable: true,
    statusBarStyle: 'black-translucent',
    title: 'Ace Space',
  },
  icons: {
    icon: '/icon.svg',
    apple: '/apple-touch-icon.png',
  },
};

export default function RootLayout({ children }) {
  return (
    <html lang="en">
      <head>
        <meta name="theme-color" content="#22d3ee" />
        <link rel="apple-touch-icon" href="/apple-touch-icon.png" />
        <link rel="manifest" href="/manifest.json" />
      </head>
      <body>
        <Script src="/webaudio-controls.js" strategy="beforeInteractive" />
        {children}
        {/* Register service worker after page load */}
        <Script id="sw-register" strategy="afterInteractive">{`
          if ('serviceWorker' in navigator) {
            window.addEventListener('load', () => {
              navigator.serviceWorker.register('/sw.js').catch(() => {});
            });
          }
        `}</Script>
      </body>
    </html>
  );
}
