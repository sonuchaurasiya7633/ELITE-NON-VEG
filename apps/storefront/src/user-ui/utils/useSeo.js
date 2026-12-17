import { useEffect, useState } from 'react';

function setHead(selector, create, attribute, value) {
  let node = document.head.querySelector(selector);
  if (!value) {
    node?.remove();
    return;
  }
  if (!node) {
    node = document.createElement(create.tag);
    Object.entries(create.attributes).forEach(([name, text]) => node.setAttribute(name, text));
    document.head.appendChild(node);
  }
  node.setAttribute(attribute, value);
}

/**
 * Search data of the open page. The server puts it into the first page; this keeps it right while the visitor moves
 * through the website without loading a new page. `status` is 'loading', 'ok', 'redirect', 'not_found' or 'error'.
 */
export function useSeo(currentPath) {
  const [path, query = ''] = currentPath.split('?');
  const category = path === '/' ? new URLSearchParams(query).get('category') : '';
  const address = category && category !== 'all' ? `/shop/${category}` : path;
  const [seo, setSeo] = useState({ status: 'loading', address });

  useEffect(() => {
    const request = new AbortController();
    fetch(`/api/v1/seo/page?path=${encodeURIComponent(address)}`, { signal: request.signal })
      .then((res) => (res.ok ? res.json() : Promise.reject(new Error('No search data'))))
      .then(({ data }) => {
        setSeo({ ...data, address });
        if (data.status === 'redirect') return;
        document.title = data.title;
        setHead('meta[name="description"]', { tag: 'meta', attributes: { name: 'description' } }, 'content', data.description);
        setHead('link[rel="canonical"]', { tag: 'link', attributes: { rel: 'canonical' } }, 'href', data.canonical);
        setHead('meta[name="robots"]', { tag: 'meta', attributes: { name: 'robots' } }, 'content', data.noindex ? 'noindex, follow' : 'index, follow, max-image-preview:large');
        const schema = document.querySelector('script[type="application/ld+json"]');
        if (schema) schema.textContent = JSON.stringify(data.jsonLd || {});
      })
      .catch((err) => {
        if (err.name !== 'AbortError') setSeo({ status: 'error', address });
      });
    return () => request.abort();
  }, [address]);

  return seo.address === address ? seo : { status: 'loading', address };
}
