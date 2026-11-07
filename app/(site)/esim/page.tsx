import { HowItWorksStrip } from "@/components/plans/HowItWorksStrip";
import { PlanCatalogue, type CatalogueKind } from "@/components/plans/PlanCatalogue";
import { JsonLd } from "@/components/seo/JsonLd";
import { CATALOGUE } from "@/lib/catalogue";
import { ROUTES, esimPath } from "@/lib/routes";
import { itemListSchema, webPageSchema } from "@/lib/schema";
import { PAGE_SEO, pageMetadata } from "@/lib/seo";

export const metadata = pageMetadata("destinations");

/** ?type= from the header menu, footer and hero search tabs. */
const KIND_FROM_TYPE: Record<string, CatalogueKind> = {
  country: "country",
  super: "regional",
  regional: "regional",
  global: "regional",
};

export default async function DestinationsPage({ searchParams }: PageProps<"/esim">) {
  const { q, type } = await searchParams;
  const query = typeof q === "string" ? q : "";
  const kind = (typeof type === "string" && KIND_FROM_TYPE[type]) || "all";
  return (
    <>
      <JsonLd
        data={[
          webPageSchema({
            type: "CollectionPage",
            name: "All eSIM destinations",
            description: PAGE_SEO.destinations.description,
            path: ROUTES.destinations,
          }),
          itemListSchema(
            CATALOGUE.map((entry) => ({
              name: `${entry.name} eSIM`,
              path: esimPath(entry.slug),
            })),
          ),
        ]}
      />
      <PlanCatalogue key={`${query}|${kind}`} initialQuery={query} initialKind={kind} />
      <div className="container" style={{ paddingTop: 56 }}>
        <HowItWorksStrip />
      </div>
    </>
  );
}
