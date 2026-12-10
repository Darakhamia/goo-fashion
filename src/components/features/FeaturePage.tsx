import type { Metadata } from "next";
import JsonLd from "@/components/seo/JsonLd";
import FeatureView from "@/components/features/FeatureView";
import { FEATURE_DICT, FEATURE_SEO, featurePath, type FeatureId } from "@/lib/feature-pages";
import { readFeatureExample } from "@/lib/server/feature-example";
import { SITE_NAME, SITE_URL, absoluteUrl, breadcrumbJsonLd, pageMetadata } from "@/lib/seo";

/*
 * The server half of a feature page (G2-27): metadata, the markup Google reads
 * (breadcrumbs, the page, its questions) and a real look for the example.
 * The markup is English, like the title and description.
 */

export function featureMetadata(id: FeatureId): Metadata {
  const seo = FEATURE_SEO[id];
  return pageMetadata({ title: seo.title, description: seo.description, path: featurePath(id) });
}

export function featureJsonLd(id: FeatureId): Record<string, unknown>[] {
  const seo = FEATURE_SEO[id];
  const url = absoluteUrl(featurePath(id));
  const faq = FEATURE_DICT.en.pages[id].faq;
  return [
    breadcrumbJsonLd([{ name: FEATURE_DICT.en.breadcrumbHome, url: absoluteUrl("/") }, { name: seo.name, url }]),
    {
      "@context": "https://schema.org",
      "@type": "WebPage",
      name: seo.title,
      description: seo.description,
      url,
      isPartOf: { "@type": "WebSite", name: SITE_NAME, url: SITE_URL },
    },
    {
      "@context": "https://schema.org",
      "@type": "FAQPage",
      mainEntity: faq.map((f) => ({
        "@type": "Question",
        name: f.q,
        acceptedAnswer: { "@type": "Answer", text: f.a },
      })),
    },
  ];
}

export default async function FeaturePage({ id }: { id: FeatureId }) {
  const example = await readFeatureExample(id);
  return (
    <>
      <JsonLd data={featureJsonLd(id)} />
      <FeatureView feature={id} example={example} />
    </>
  );
}
