import Image from "next/image";
import { useQuery } from "@tanstack/react-query";
import { getRequestPhoto } from "@/api/storefront-requests";

export function ReferencePhoto({ photo }: { photo: string }) {
  return <Image unoptimized src={`data:image/webp;base64,${photo}`} alt="Buyer reference photo"
    width={800} height={800} className="h-auto w-full max-w-lg rounded-lg" />;
}

export function RequestPhoto({ id }: { id: number }) {
  const query = useQuery({
    queryKey: ["storefront-request-photo", id],
    queryFn: () => getRequestPhoto(id),
    gcTime: 0,
    retry: false,
  });
  if (query.isError) return <p role="alert">Photo unavailable. <button type="button" className="underline" onClick={() => void query.refetch()}>Retry</button></p>;
  return query.data ? <ReferencePhoto photo={query.data} /> : <p role="status">Loading reference photo…</p>;
}
