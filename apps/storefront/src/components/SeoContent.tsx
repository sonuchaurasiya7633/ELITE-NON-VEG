import React from 'react';
import type { SeoPage } from '../services/seo';

/**
 * The content of a page as plain HTML. It is in the first answer of the server, for search engines, AI assistants and
 * browsers without JavaScript. Visitors see the full website as soon as it has loaded; it shows the same content.
 */
export function SeoContent({ page }: { page: SeoPage }) {
  return (
    <main className="mx-auto max-w-4xl space-y-6 px-4 py-10 text-[15px] leading-relaxed text-[#0d263a]">
      <nav aria-label="Breadcrumb" className="text-sm">
        <a href="/">Home</a>
        {page.breadcrumbs.map((crumb) => (
          <React.Fragment key={crumb.path}>
            {' › '}
            <a href={crumb.path}>{crumb.name}</a>
          </React.Fragment>
        ))}
      </nav>
      <h1 className="text-3xl font-black">{page.heading}</h1>
      {page.answer && <p>{page.answer}</p>}
      {page.paragraphs.map((text, i) => (
        <p key={i}>{text}</p>
      ))}
      {page.sections.map(({ title, body }, i) => (
        <section key={i}>
          {title && <h2 className="text-xl font-bold">{title}</h2>}
          {body && <p>{body}</p>}
        </section>
      ))}
      {page.links.length > 0 && (
        <ul className="list-disc pl-5">
          {page.links.map((link) => (
            <li key={link.path + link.label}>
              <a href={link.path} className="font-semibold underline">
                {link.label}
              </a>
              {link.note && `: ${link.note}`}
            </li>
          ))}
        </ul>
      )}
      {page.faqs.length > 0 && (
        <section>
          <h2 className="text-xl font-bold">Questions and answers</h2>
          {page.faqs.map((faq) => (
            <div key={faq.question} className="mt-3">
              <h3 className="font-bold">{faq.question}</h3>
              <p>{faq.answer}</p>
            </div>
          ))}
        </section>
      )}
    </main>
  );
}

/** Structured data. "<" is escaped so that a text can never close the script tag. */
export function JsonLd({ data }: { data: Record<string, unknown> }) {
  return <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(data).replace(/</g, '\\u003c') }} />;
}
