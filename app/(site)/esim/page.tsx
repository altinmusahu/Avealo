import { HowItWorksStrip } from "@/components/plans/HowItWorksStrip";
import { PlanCatalogue, type CatalogueKind } from "@/components/plans/PlanCatalogue";
import { JsonLd } from "@/components/seo/JsonLd";
import { Breadcrumb } from "@/components/ui/Breadcrumb";
import { ROUTES, esimPath } from "@/lib/routes";
import { itemListSchema, webPageSchema } from "@/lib/schema";
import { PAGE_SEO, pageMetadata } from "@/lib/seo";
import { getCatalogue } from "@/server/modules/catalogue/megaesim";

export const metadata = pageMetadata("destinations");

/** ?type= from the header menu, footer and hero search tabs. */
const KIND_FROM_TYPE: Record<string, CatalogueKind> = {
  country: "country",
  super: "regional",
  regional: "regional",
  global: "regional",
};

export default async function DestinationsPage({ searchParams }: PageProps<"/esim">) {
  const [{ q, type }, { entries, unavailable }] = await Promise.all([searchParams, getCatalogue()]);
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
            entries.map((entry) => ({
              name: `${entry.name} eSIM`,
              path: esimPath(entry.slug),
            })),
          ),
        ]}
      />
      <PlanCatalogue
        key={`${query}|${kind}`}
        entries={entries}
        unavailable={unavailable}
        initialQuery={query}
        initialKind={kind}
        breadcrumb={
          <Breadcrumb
            tone="light"
            items={[
              { label: "Home", href: ROUTES.home },
              { label: "eSIMs", href: ROUTES.destinations },
            ]}
          />
        }
      />
      <div className="container" style={{ paddingTop: 56 }}>
        <HowItWorksStrip />
      </div>
    </>
  );
}
