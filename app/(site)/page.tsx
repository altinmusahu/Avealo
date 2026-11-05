import type { Metadata } from "next";
import { AppPromo } from "@/components/marketing/AppPromo";
import { AppShowcase } from "@/components/marketing/AppShowcase";
import { Destinations } from "@/components/marketing/Destinations";
import { FinalCta } from "@/components/marketing/FinalCta";
import { Hero } from "@/components/marketing/Hero";
import { HowItWorks } from "@/components/marketing/HowItWorks";
import { Plans } from "@/components/marketing/Plans";

export const metadata: Metadata = {
  alternates: { canonical: "/" },
  robots: {
    index: true,
    follow: true,
  },
};

export default function Home() {
  return (
    <>
      <Hero />
      <HowItWorks />
      <AppShowcase />
      <Destinations />
      <AppPromo />
      <Plans />
      <FinalCta />
    </>
  );
}
