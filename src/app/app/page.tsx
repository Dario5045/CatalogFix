import type { Metadata } from 'next';
import { getServerDictionary } from '@/i18n/server';
import { Workspace } from '@/components/app/Workspace';

export const runtime = 'edge';

export function generateMetadata(): Metadata {
  const { dictionary } = getServerDictionary();
  return {
    title: `${dictionary.app.title} · CatalogFix`,
    description: dictionary.meta.description,
  };
}

export default function AnalyzerPage() {
  return <Workspace />;
}
