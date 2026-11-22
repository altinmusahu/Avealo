import { AppPromo } from "@/components/marketing/AppPromo";
import { Hero } from "@/components/marketing/Hero";
import { HomeFaq } from "@/components/marketing/HomeFaq";
import { HowItWorks } from "@/components/marketing/HowItWorks";
import { PopularPlans } from "@/components/marketing/PopularPlans";
import { WhyAvealo } from "@/components/marketing/WhyAvealo";
import { JsonLd } from "@/components/seo/JsonLd";
import { organizationSchema, websiteSchema } from "@/lib/schema";
import { pageMetadata } from "@/lib/seo";
import { getCatalogue } from "@/server/modules/catalogue/megaesim";

export const metadata = pageMetadata("home");

export default async function Home() {
  const { entries } = await getCatalogue();
  return (
    <>
      <JsonLd data={[organizationSchema(), websiteSchema()]} />
      <Hero entries={entries} />
      <PopularPlans entries={entries} />
      <HowItWorks />
      <WhyAvealo />
      <AppPromo />
      <HomeFaq />
    </>
  );
}
