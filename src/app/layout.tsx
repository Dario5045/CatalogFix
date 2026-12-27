import type { Metadata } from 'next';
import localFont from 'next/font/local';
import './globals.css';
import { I18nProvider } from '@/i18n/provider';
import { getServerDictionary } from '@/i18n/server';
import { PlanProvider } from '@/components/providers/PlanProvider';

// Todas las rutas se ejecutan en el Edge Runtime (requisito de Cloudflare Pages).
export const runtime = 'edge';

// Fuentes variables alojadas en el propio proyecto (Fontsource, licencia OFL):
// el build no depende de descargar nada de Google Fonts.
const inter = localFont({
  src: './fonts/inter-latin-wght-normal.woff2',
  variable: '--font-inter',
  display: 'swap',
  weight: '100 900',
});

const display = localFont({
  src: './fonts/plus-jakarta-sans-latin-wght-normal.woff2',
  variable: '--font-display',
  display: 'swap',
  weight: '200 800',
});

export function generateMetadata(): Metadata {
  const { locale, dictionary } = getServerDictionary();
  return {
    metadataBase: new URL(process.env.NEXT_PUBLIC_SITE_URL ?? 'https://catalogfix.app'),
    title: dictionary.meta.title,
    description: dictionary.meta.description,
    applicationName: 'CatalogFix',
    keywords: [
      'catálogo',
      'CSV',
      'Excel',
      'Shopify',
      'WooCommerce',
      'importar productos',
      'catalog',
      'product import',
    ],
    openGraph: {
      title: dictionary.meta.title,
      description: dictionary.meta.description,
      siteName: 'CatalogFix',
      type: 'website',
      locale: locale === 'es' ? 'es_ES' : 'en_US',
    },
    twitter: {
      card: 'summary_large_image',
      title: dictionary.meta.title,
      description: dictionary.meta.description,
    },
  };
}

export default function RootLayout({ children }: { children: React.ReactNode }) {
  const { locale, dictionary } = getServerDictionary();

  return (
    <html lang={locale} className={`${inter.variable} ${display.variable}`}>
      <body className="min-h-screen bg-white font-sans text-ink-900 antialiased">
        <I18nProvider locale={locale} dictionary={dictionary}>
          <PlanProvider>{children}</PlanProvider>
        </I18nProvider>
      </body>
    </html>
  );
}
