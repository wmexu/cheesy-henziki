import type { Metadata } from 'next';
import '@fontsource/inter/400.css';
import '@fontsource/inter/500.css';
import '@fontsource/inter/600.css';
import '@fontsource/inter/700.css';
import { I18nProvider } from '@/i18n/I18nProvider';
import './globals.css';

export const metadata: Metadata = {
  title: 'tri.draughts — Online 2 & 3 Player Draughts',
  description: 'Online Russian, English, and Giveaway draughts for 2 and 3 players.',
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="ru">
      <body className="min-h-screen bg-[#262421] text-[#E6E3DF] antialiased selection:bg-[#629924]/40 selection:text-[#E6E3DF]">
        <I18nProvider>{children}</I18nProvider>
      </body>
    </html>
  );
}
