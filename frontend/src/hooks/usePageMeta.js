import { useEffect } from 'react';
import { SITE } from '../routes';

function setTag(selector, create, attr, value) {
  let el = document.head.querySelector(selector);
  if (!el) {
    el = create();
    document.head.appendChild(el);
  }
  el.setAttribute(attr, value);
}

function meta(key, keyAttr, content) {
  setTag(`meta[${keyAttr}="${key}"]`, () => {
    const m = document.createElement('meta');
    m.setAttribute(keyAttr, key);
    return m;
  }, 'content', content);
}

// Sets per-page title, description, canonical, image, and robots tags.
export default function usePageMeta({ title, description, path, image, robots }) {
  useEffect(() => {
    const url = SITE + path;
    const imageUrl = image
      ? (image.startsWith('http') ? image : SITE + image)
      : `${SITE}/og/site.png`;
    document.title = title;
    meta('description', 'name', description);
    meta('og:title', 'property', title);
    meta('og:description', 'property', description);
    meta('og:url', 'property', url);
    meta('og:image', 'property', imageUrl);
    meta('twitter:title', 'name', title);
    meta('twitter:description', 'name', description);
    meta('twitter:image', 'name', imageUrl);
    const canonical = document.head.querySelector('link[rel="canonical"]');
    if (robots === 'noindex') {
      if (canonical) canonical.remove();
    } else {
      setTag('link[rel="canonical"]', () => {
        const l = document.createElement('link');
        l.setAttribute('rel', 'canonical');
        return l;
      }, 'href', url);
    }
    const robotsTag = document.head.querySelector('meta[name="robots"]');
    if (robots) {
      meta('robots', 'name', robots);
    } else if (robotsTag) {
      robotsTag.remove();
    }
  }, [title, description, path, image, robots]);
}
