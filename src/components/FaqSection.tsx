import React from "react";
import { DEFAULT_LOCALE } from "@/i18n/locales";
import { getDictionary } from "@/i18n/dictionaries";

/**
 * MKT-4 — Zero-JS accessible `<details>/<summary>` FAQ accordion + 1:1 synchronized `FAQPage` JSON-LD.
 * Every question and answer in the JSON-LD is rendered visibly on the page (Google Rich Results compliant).
 */
export default function FaqSection({ locale = DEFAULT_LOCALE }: { locale?: string }) {
  const dict = getDictionary(locale);
  const faqSchema = {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: dict.faq.items.map((item) => ({
      "@type": "Question",
      name: item.question,
      acceptedAnswer: {
        "@type": "Answer",
        text: item.answer,
      },
    })),
  };

  return (
    <section id="faq" className="ei-faq-section" aria-labelledby="ei-faq-heading">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(faqSchema) }}
      />
      <div className="container">
        <div className="section-heading">
          <h2 id="ei-faq-heading">{dict.faq.heading}</h2>
          <p>{dict.faq.subheading}</p>
        </div>
        <div className="ei-faq-list">
          {dict.faq.items.map((item, idx) => (
            <details key={item.question} className="ei-faq-item" open={idx === 0}>
              <summary className="ei-faq-q">
                <span>{item.question}</span>
                <span className="ei-faq-icon" aria-hidden="true">+</span>
              </summary>
              <div className="ei-faq-a">
                <p>{item.answer}</p>
              </div>
            </details>
          ))}
        </div>
      </div>
    </section>
  );
}
