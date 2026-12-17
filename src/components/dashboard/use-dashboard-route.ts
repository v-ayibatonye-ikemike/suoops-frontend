import { useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import { settingsOwner } from "./settings-destination";

export function useDashboardRoute() {
  const pathname = usePathname();
  const [hash, setHash] = useState("");
  useEffect(() => {
    const sync = () => setHash(window.location.hash);
    sync();
    window.addEventListener("hashchange", sync);
    window.addEventListener("popstate", sync);
    return () => {
      window.removeEventListener("hashchange", sync);
      window.removeEventListener("popstate", sync);
    };
  }, [pathname]);

  const isActive = (href: string) => {
    if (pathname === "/dashboard/settings") {
      return href === settingsOwner(hash.slice(1));
    }
    return pathname === href || (href !== "/dashboard" && pathname.startsWith(`${href}/`));
  };
  return { pathname, isActive };
}
