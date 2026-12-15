const vancouverDate = new Intl.DateTimeFormat('en-CA', {
  timeZone: 'America/Vancouver',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
});

function dateKey(item) {
  return item.date.match(/^\d{4}-\d{2}-\d{2}(?!\d)/)?.[0];
}

function eventKey(item) {
  try {
    const url = new URL(item.url);
    if (url.protocol === 'https:' || url.protocol === 'http:') {
      const params = url.searchParams;
      for (const key of [...params.keys()]) {
        if (/^utm_/i.test(key) || /^(fbclid|gclid)$/i.test(key)) params.delete(key);
        if (url.hostname === 'luma.com' && key === 'cta_id') params.delete(key);
        if (url.hostname.endsWith('.meetup.com') && key === 'eventOrigin') params.delete(key);
        if (/^(?:www\.)?eventbrite\.(?:ca|com)$/.test(url.hostname) && key === 'aff') params.delete(key);
      }
      params.sort();
      return `url:${url.host}${url.pathname.replace(/\/+$/, '')}${url.search}${url.hash}`;
    }
  } catch {
    // Linkless or malformed URLs fall back to the title.
  }
  return `title:${item.title.trim().replace(/\s+/g, ' ').toLowerCase()}`;
}

// editions is ordered newest first, as exported by editions.ts.
export function upcomingEvents(editions, latest, field, now = new Date()) {
  const today = vancouverDate.format(now);
  const seen = new Set();
  const items = [];
  // Keep the existing single-edition fallback when nothing has been published.
  const sources = latest.status === 'published'
    ? editions.filter((edition) => edition.status === 'published')
    : [latest];

  for (const edition of sources) {
    for (const item of edition[field] ?? []) {
      const date = dateKey(item);
      if (date ? date < today : edition !== latest) continue;

      // One organizer link can be reused for multiple occurrences.
      const key = `${date ?? ''}|${eventKey(item)}`;
      if (seen.has(key)) continue;
      seen.add(key);
      items.push({ ...item, sourceEditionDate: edition.date });
    }
  }

  return items.sort((a, b) => (dateKey(a) ?? '9999').localeCompare(dateKey(b) ?? '9999'));
}
