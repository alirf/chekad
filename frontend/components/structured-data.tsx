import "server-only";

import { serializeJsonLd } from "../lib/json-ld";
import { buildStructuredData, type Crumb, type PageInput } from "../lib/structured-data";
import { Breadcrumbs } from "./site-ui";

export async function StructuredData(input: PageInput) {
  const graph = await buildStructuredData(input);
  if (!graph) return null;
  return <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: serializeJsonLd(graph) }} />;
}

/** Use the exact same labels and destinations as the existing visible navigation. */
export function PageBreadcrumbs({ items, ...input }: PageInput & { items: Crumb[] }) {
  return (
    <>
      <StructuredData {...input} breadcrumbs={items} />
      <Breadcrumbs items={items} />
    </>
  );
}
