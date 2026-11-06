import { AppPromo } from "@/components/marketing/AppPromo";
import { Destinations } from "@/components/marketing/Destinations";
import { Hero } from "@/components/marketing/Hero";
import { Plans } from "@/components/marketing/Plans";
import { HowItWorks } from "@/components/marketing/HowItWorks";
import { JsonLd } from "@/components/seo/JsonLd";
import { organizationSchema, websiteSchema } from "@/lib/schema";
import { pageMetadata } from "@/lib/seo";

export const metadata = pageMetadata("home");

export default function Home() {
  return (
    <>
      <JsonLd data={[organizationSchema(), websiteSchema()]} />
      <Hero />
      <Destinations />
      <Plans />
      <HowItWorks />
      <AppPromo />
    </>
  );
}
