import { Cta } from "@/components/Cta";
import { Destinations } from "@/components/Destinations";
import { Footer } from "@/components/Footer";
import { Hero } from "@/components/Hero";
import { HowItWorks } from "@/components/HowItWorks";
import { Navbar } from "@/components/Navbar";
import { Plans } from "@/components/Plans";
import { RevealObserver } from "@/components/RevealObserver";

export default function Home() {
  return (
    <>
      <Navbar />
      <main>
        <Hero />
        <Destinations />
        <HowItWorks />
        <Plans />
        <Cta />
      </main>
      <Footer />
      <RevealObserver />
    </>
  );
}
