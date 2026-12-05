import type { Metadata } from 'next';
import {
  Plus_Jakarta_Sans,
  DM_Sans,
  JetBrains_Mono,
  Chakra_Petch,
  Patrick_Hand,
} from 'next/font/google';
import './globals.css';

const plusJakarta = Plus_Jakarta_Sans({
  subsets: ['latin'],
  weight: ['500', '600', '700', '800'],
  variable: '--font-display',
  display: 'swap',
});

const dmSans = DM_Sans({
  subsets: ['latin'],
  weight: ['400', '500', '600', '700'],
  variable: '--font-sans',
  display: 'swap',
});

const jetbrainsMono = JetBrains_Mono({
  subsets: ['latin'],
  weight: ['400', '500', '600'],
  variable: '--font-mono',
  display: 'swap',
});

const chakraPetch = Chakra_Petch({
  subsets: ['latin'],
  weight: ['600', '700'],
  variable: '--font-cyber',
  display: 'swap',
});

const patrickHand = Patrick_Hand({
  subsets: ['latin'],
  weight: ['400'],
  variable: '--font-hand',
  display: 'swap',
});

export const metadata: Metadata = {
  title: 'Repo Reel Studio',
  description:
    'Turn any public GitHub repository into a vertical 1080x1920 illustrated-karaoke promo video directly in your browser.',
  openGraph: {
    title: 'Repo Reel Studio',
    description:
      'Turn any public GitHub repository into a vertical 1080x1920 illustrated-karaoke promo video directly in your browser.',
    type: 'website',
  },
  twitter: {
    card: 'summary_large_image',
    title: 'Repo Reel Studio',
    description:
      'Turn any public GitHub repository into a vertical 1080x1920 illustrated-karaoke promo video directly in your browser.',
  },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html
      lang="en"
      className={`dark ${plusJakarta.variable} ${dmSans.variable} ${jetbrainsMono.variable} ${chakraPetch.variable} ${patrickHand.variable}`}
    >
      <body
        suppressHydrationWarning
        className="min-h-screen bg-[#090A0F] text-slate-100 font-sans antialiased selection:bg-amber-400/25 selection:text-amber-200"
      >
        {children}
      </body>
    </html>
  );
}
