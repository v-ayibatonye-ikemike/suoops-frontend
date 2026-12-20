import { body, heading } from "./fonts";
import { ShareStudio } from "./share-studio";

export default function ShareMetricsPage() {
  return <ShareStudio fonts={{ heading: heading.style.fontFamily, body: body.style.fontFamily }} />;
}
