'use client';
import React from 'react';

/** The answer and questions of a page, as search engines and AI assistants read them. */
export default function QuickAnswers({ seo }) {
  if (seo.status !== 'ok' || seo.noindex || seo.address === '/faq' || seo.faqs.length === 0) return null;
  const showAnswer = seo.answer && ['product', 'category'].includes(seo.kind);
  return (
    <section aria-labelledby="quick-answers-title" className="mx-auto max-w-7xl px-4 py-8 sm:px-8">
      <div className="rounded-3xl border border-stone-200 bg-white p-6 sm:p-8">
        <h2 id="quick-answers-title" className="text-xl font-black text-[#0d263a]">
          Quick answers
        </h2>
        {showAnswer && <p className="mt-2 max-w-3xl text-sm leading-relaxed text-stone-600">{seo.answer}</p>}
        <div className="mt-4 divide-y divide-stone-100">
          {seo.faqs.map((faq) => (
            <details key={faq.question} className="group py-3">
              <summary className="flex cursor-pointer items-center justify-between gap-3 text-sm font-extrabold text-[#0d263a]">
                {faq.question}
                <i className="fa-solid fa-chevron-down text-xs text-stone-400 transition group-open:rotate-180" aria-hidden="true" />
              </summary>
              <p className="mt-2 max-w-3xl text-sm leading-relaxed text-stone-600">{faq.answer}</p>
            </details>
          ))}
        </div>
      </div>
    </section>
  );
}
