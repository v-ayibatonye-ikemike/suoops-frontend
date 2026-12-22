import { ShareResults } from "@/features/share-results/share-results";
import { body, heading } from "./fonts";

export default function ShareResultsPage() {
  return <ShareResults fonts={{ heading: heading.style.fontFamily, body: body.style.fontFamily }} />;
}
