import { AppPromo } from "@/components/marketing/AppPromo";
import { CheckPhone } from "@/components/marketing/CheckPhone";
import { DataEstimator } from "@/components/marketing/DataEstimator";
import { ExploreDestinations } from "@/components/marketing/ExploreDestinations";
import { Hero } from "@/components/marketing/Hero";
import { HomeFaq } from "@/components/marketing/HomeFaq";
import { HowItWorks } from "@/components/marketing/HowItWorks";
import { popularPlans, PopularPlans } from "@/components/marketing/PopularPlans";
import { UnlimitedPlans } from "@/components/marketing/UnlimitedPlans";
import { WhyAvealo } from "@/components/marketing/WhyAvealo";
import { JsonLd } from "@/components/seo/JsonLd";
import { appStoreLinks } from "@/lib/app-stores";
import { organizationSchema, websiteSchema } from "@/lib/schema";
import { pageMetadata } from "@/lib/seo";
import { lowestUnlimitedPrice, unlimitedPlans } from "@/lib/unlimited-plans";
import { getCatalogue, getPlans } from "@/server/modules/catalogue/catalogue";

export const generateMetadata = () => pageMetadata("home");

export default async function Home() {
  const { entries } = await getCatalogue();
  const [popular, unlimited] = await Promise.all([popularPlans(entries, getPlans), unlimitedPlans(entries, getPlans)]);
  return (
    <>
      <JsonLd data={[organizationSchema(), websiteSchema()]} />
      <Hero entries={entries} stores={appStoreLinks()} unlimitedFromMinor={lowestUnlimitedPrice(unlimited)} />
      <UnlimitedPlans groups={unlimited} />
      <PopularPlans items={popular} />
      <HowItWorks />
      <CheckPhone />
      <DataEstimator />
      <ExploreDestinations entries={entries} />
      <HomeFaq />
      <WhyAvealo />
      <AppPromo />
    </>
  );
}
