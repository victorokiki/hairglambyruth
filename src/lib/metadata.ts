import type { Metadata } from 'next';

export function pageMeta(title: string, description: string, path?: string): Metadata {
  return {
    title,
    description,
    alternates: path ? { canonical: path } : undefined,
    openGraph: {
      type: 'website',
      title,
      description,
      url: path,
      images: ['/share.jpg'],
    },
  };
}
