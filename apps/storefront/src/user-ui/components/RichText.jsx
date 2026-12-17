'use client';
import React from 'react';

/** **bold** and [text](/link) inside one line. Other links than website and https links stay plain text. */
function inline(text) {
  return text.split(/(\*\*[^*]+\*\*|\[[^\]]+\]\([^)\s]+\))/g).map((part, i) => {
    if (/^\*\*.+\*\*$/.test(part)) return <strong key={i}>{part.slice(2, -2)}</strong>;
    const link = part.match(/^\[([^\]]+)\]\(([^)\s]+)\)$/);
    if (!link) return part;
    return /^(\/(?!\/)|https?:\/\/)/i.test(link[2]) ? (
      <a key={i} href={link[2]} className="font-bold text-[#D32323] underline">
        {link[1]}
      </a>
    ) : (
      link[1]
    );
  });
}

/** Text written in the admin panel: ## headings, - lists and paragraphs. It is never treated as HTML. */
export default function RichText({ text }) {
  const blocks = [];
  for (const raw of String(text || '').split(/\r?\n/)) {
    const line = raw.trim();
    const last = blocks[blocks.length - 1];
    if (!line) blocks.push({ type: 'gap' });
    else if (/^#{1,4}\s/.test(line)) blocks.push({ type: line.startsWith('###') ? 'h3' : 'h2', text: line.replace(/^#+\s+/, '') });
    else if (/^([-*•]|\d+\.)\s/.test(line)) {
      const item = line.replace(/^([-*•]|\d+\.)\s+/, '');
      const type = /^\d/.test(line) ? 'ol' : 'ul';
      if (last?.type === type) last.items.push(item);
      else blocks.push({ type, items: [item] });
    } else if (last?.type === 'p') last.text += ` ${line}`;
    else blocks.push({ type: 'p', text: line });
  }
  return (
    <div className="space-y-4 text-[15px] leading-relaxed text-stone-700">
      {blocks.map(({ type: Tag, text: content, items }, i) => {
        if (Tag === 'gap') return null;
        if (items) {
          return (
            <Tag key={i} className={`space-y-1.5 pl-5 ${Tag === 'ol' ? 'list-decimal' : 'list-disc'}`}>
              {items.map((item, n) => (
                <li key={n}>{inline(item)}</li>
              ))}
            </Tag>
          );
        }
        const look = { h2: 'pt-3 text-xl font-black text-[#0d263a]', h3: 'pt-2 text-base font-black text-[#0d263a]' }[Tag];
        return (
          <Tag key={i} className={look}>
            {inline(content)}
          </Tag>
        );
      })}
    </div>
  );
}
