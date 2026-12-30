import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { NICHES, getNiche } from "@/features/business-niche/niches";
import { demoStore } from "@/features/marketing/demo-stores";
import { nicheAudience } from "@/features/marketing/niche-marketing";
import { publicPageSeo } from "@/lib/seo";
import { DemoStoreView } from "./demo-store-view";

type Props = { params: Promise<{ niche: string }> };

export const dynamicParams = false;

export function generateStaticParams() {
  return NICHES.map(({ key }) => ({ niche: key }));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const niche = getNiche((await params).niche);
  if (!niche) return {};
  const title = `Demo store for ${nicheAudience(niche.key).audience} — SuoOps`;
  const description = `See what your customers see: a sample ${niche.label.toLowerCase()} store link on SuoOps. Made-up business and prices.`;
  return { title: { absolute: title }, description, ...publicPageSeo(`/demo/${niche.key}`, title, description) };
}

export default async function DemoStorePage({ params }: Props) {
  const store = demoStore((await params).niche);
  if (!store) notFound();
  return <DemoStoreView store={store} />;
}
