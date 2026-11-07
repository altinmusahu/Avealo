import { AppPromo } from "@/components/marketing/AppPromo";
import { Hero } from "@/components/marketing/Hero";
import { HomeFaq } from "@/components/marketing/HomeFaq";
import { HowItWorks } from "@/components/marketing/HowItWorks";
import { PopularPlans } from "@/components/marketing/PopularPlans";
import { WhyAvealo } from "@/components/marketing/WhyAvealo";
import { JsonLd } from "@/components/seo/JsonLd";
import { organizationSchema, websiteSchema } from "@/lib/schema";
import { pageMetadata } from "@/lib/seo";

export const metadata = pageMetadata("home");

export default function Home() {
  return (
    <>
      <JsonLd data={[organizationSchema(), websiteSchema()]} />
      <Hero />
      <PopularPlans />
      <HowItWorks />
      <WhyAvealo />
      <AppPromo />
      <HomeFaq />
    </>
  );
}
