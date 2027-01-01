import type { Metadata } from 'next';
import { SITE_URL } from '@/shared/constants/site';
import { pageShareMeta } from './pageShare';

export type ServicePage = {
  path: string;
  title: string;
  description: string;
  image?: string;
  imageAlt?: string;
  citations?: string[];
};

export function serviceMeta(page: ServicePage): Metadata {
  const url = SITE_URL + page.path;
  const { title, description, imageAlt } = page;
  return {
    title, description, alternates: { canonical: url },
    ...pageShareMeta({ title, description, url, imageAlt, image: page.image ? { url: SITE_URL + page.image } : undefined }),
  };
}

export function ServiceSchema({ page, type = 'WebPage', parents = [], source }: {
  page: ServicePage;
  type?: 'WebPage' | 'CollectionPage' | 'ImageGallery' | 'ItemPage';
  parents?: { path: string; title: string }[];
  source?: string;
}) {
  const url = SITE_URL + page.path;
  const trail = [{ path: '/', title: '서울경제 AI LENS' }, ...parents, page];
  const data = {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': type, '@id': url + '#page', url, name: page.title, description: page.description,
        citation: page.citations,
        inLanguage: 'ko-KR', isPartOf: { '@id': SITE_URL + '/#website' },
        publisher: { '@id': SITE_URL + '/#organization' },
        breadcrumb: { '@id': url + '#breadcrumb' },
        ...(source && page.image && {
          mainEntity: {
            '@type': 'ImageObject', '@id': url + '#image', contentUrl: SITE_URL + page.image,
            name: page.title, description: page.imageAlt, creditText: '서울경제신문 AI LENS',
            isBasedOn: source, representativeOfPage: true,
          },
        }),
      },
      {
        '@type': 'BreadcrumbList', '@id': url + '#breadcrumb',
        itemListElement: trail.map(({ title, path }, i) => ({
          '@type': 'ListItem', position: i + 1, name: title, item: SITE_URL + path,
        })),
      },
    ],
  };
  return <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(data).replace(/</g, '\\u003c') }} />;
}
