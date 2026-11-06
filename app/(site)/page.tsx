import { AppPromo } from "@/components/marketing/AppPromo";
import { AppShowcase } from "@/components/marketing/AppShowcase";
import { Destinations } from "@/components/marketing/Destinations";
import { FinalCta } from "@/components/marketing/FinalCta";
import { Hero } from "@/components/marketing/Hero";
import { HowItWorks } from "@/components/marketing/HowItWorks";
import { Plans } from "@/components/marketing/Plans";
import { JsonLd } from "@/components/seo/JsonLd";
import { organizationSchema, websiteSchema } from "@/lib/schema";
import { pageMetadata } from "@/lib/seo";

export const metadata = pageMetadata("home");

export default function Home() {
  return (
    <>
      <JsonLd data={[organizationSchema(), websiteSchema()]} />
      <Hero />
      <Plans />
      <Destinations />
      <HowItWorks />
      <AppShowcase />
      <AppPromo />
      <FinalCta />
    </>
  );
}
