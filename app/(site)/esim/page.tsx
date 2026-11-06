import { PlanCatalogue } from "@/components/plans/PlanCatalogue";
import { JsonLd } from "@/components/seo/JsonLd";
import { CATALOGUE } from "@/lib/catalogue";
import { ROUTES, esimPath } from "@/lib/routes";
import { itemListSchema, webPageSchema } from "@/lib/schema";
import { PAGE_SEO, pageMetadata } from "@/lib/seo";
export const metadata = pageMetadata("destinations");
export default async function DestinationsPage({
  searchParams,
}: PageProps<"/esim">) {
  const { q } = await searchParams;
  const query = typeof q === "string" ? q : "";
  return (
    <div className="container">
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
      <PlanCatalogue key={query} initialQuery={query} />
    </div>
  );
}
