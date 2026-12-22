"use client";

import { Cta } from "./cta";
import { Examples } from "./examples";
import { Faq } from "./faq";
import { Features } from "./features";
import { Footer } from "./footer";
import { Header } from "./header";
import { Hero } from "./hero";
import { HowItWorks } from "./how-it-works";
import { Logos } from "./logos";
import { Pricing } from "./pricing";
import { QueueDialog, QueueProvider } from "./queue";
import { Reviews } from "./reviews";

export function Landing() {
  return (
    <QueueProvider>
      <div className="min-h-screen bg-background text-foreground">
        <Header />
        <main>
          <Hero />
          <Logos />
          <Features />
          <Examples />
          <HowItWorks />
          <Pricing />
          <Reviews />
          <Faq />
          <Cta />
        </main>
        <Footer />
        <QueueDialog />
      </div>
    </QueueProvider>
  );
}
