import { permanentRedirect } from "next/navigation";

export function GET() {
  permanentRedirect("/opengraph-image.png");
}
