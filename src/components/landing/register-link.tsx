"use client";

import Link from "next/link";
import { Suspense, type ComponentProps } from "react";

import { isNicheKey } from "@/features/business-niche/niches";
import { useRegisterHref, useTrackedHref } from "@/hooks/use-tracking-params";

/** Adds a valid niche key to a /register href, keeping its other params. */
export function withNiche(href: string, niche?: string | null): string {
  if (!isNicheKey(niche)) return href;
  const [path, query = ""] = href.split("?");
  const params = new URLSearchParams(query);
  params.set("niche", niche);
  return `${path}?${params.toString()}`;
}

type Props = Omit<ComponentProps<typeof Link>, "href"> & { niche?: string | null };

function TrackedRegisterLink({ niche, ...props }: Props) {
  const href = useRegisterHref();
  return <Link href={withNiche(href, niche)} {...props} />;
}

/**
 * Link to /register that keeps tracking params (ref, utm_*, gclid) from the
 * current URL and adds the niche. Renders a plain link on the server so the
 * button is there before JavaScript loads.
 */
export function RegisterLink(props: Props) {
  const { niche, ...rest } = props;
  return (
    <Suspense fallback={<Link href={withNiche("/register", niche)} {...rest} />}>
      <TrackedRegisterLink {...props} />
    </Suspense>
  );
}

type TrackedProps = Omit<ComponentProps<typeof Link>, "href"> & { path: string };

function TrackedPathLink({ path, ...props }: TrackedProps) {
  return <Link href={useTrackedHref(path)} {...props} />;
}

/** Internal link that carries the current page's tracking params (ref, utm_*, gclid). */
export function TrackedLink(props: TrackedProps) {
  const { path, ...rest } = props;
  return (
    <Suspense fallback={<Link href={path} {...rest} />}>
      <TrackedPathLink {...props} />
    </Suspense>
  );
}
