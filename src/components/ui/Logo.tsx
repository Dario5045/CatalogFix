import Image from 'next/image';
import Link from 'next/link';
import { cn } from '@/lib/cn';

/** Marca de CatalogFix: icono de la app + wordmark. */
export function Logo({
  className,
  href = '/',
  invert = false,
}: {
  className?: string;
  href?: string;
  invert?: boolean;
}) {
  return (
    <Link href={href} className={cn('group inline-flex items-center gap-2.5', className)} aria-label="CatalogFix">
      <span className="relative inline-flex h-9 w-9 shrink-0 items-center justify-center transition-transform duration-200 group-hover:scale-105">
        <Image
          src="/catalogfix-icon.png"
          alt=""
          width={36}
          height={36}
          className="h-9 w-9 drop-shadow-[0_6px_12px_rgba(30,58,138,0.28)]"
        />
      </span>
      <span
        className={cn(
          'font-display text-xl font-bold tracking-tight',
          invert ? 'text-white' : 'text-ink-900',
        )}
      >
        Catalog<span className={invert ? 'text-brand-300' : 'text-brand-600'}>Fix</span>
      </span>
    </Link>
  );
}
