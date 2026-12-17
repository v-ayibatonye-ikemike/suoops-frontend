export function FeaturePreview({ feature }: { feature: string }) {
  return (
    <p className="my-3 rounded-lg border-l-4 border-amber-400 bg-amber-50 px-3 py-2 text-sm leading-5 text-amber-950">
      <strong>{feature} preview.</strong> Full rollout planned for January 2027. Availability may vary by account.
    </p>
  );
}
