import Link from 'next/link';
import { getServerDictionary } from '@/i18n/server';

export const runtime = 'edge';

/** Página 404 (Edge Runtime para que Cloudflare Pages pueda desplegarla). */
export default function NotFound() {
  const { locale } = getServerDictionary();
  const es = locale === 'es';

  return (
    <main className="flex min-h-screen items-center justify-center bg-ink-50 px-6 py-20 text-center">
      <div className="max-w-md">
        <p className="font-display text-6xl font-extrabold tracking-tight text-brand-600">404</p>
        <h1 className="mt-4 font-display text-2xl font-bold text-ink-900">
          {es ? 'Página no encontrada' : 'Page not found'}
        </h1>
        <p className="mt-3 text-sm leading-relaxed text-ink-600">
          {es
            ? 'La página que buscas no existe o se ha movido.'
            : 'The page you are looking for does not exist or has moved.'}
        </p>
        <Link
          href="/"
          className="mt-8 inline-flex items-center justify-center rounded-xl bg-brand-600 px-5 py-3 text-sm font-semibold text-white transition-colors hover:bg-brand-700"
        >
          {es ? 'Volver al inicio' : 'Back to home'}
        </Link>
      </div>
    </main>
  );
}
