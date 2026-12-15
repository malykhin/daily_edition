import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { upcomingEvents } from '../src/lib/upcoming-events.mjs';

const now = new Date('2026-12-15T06:30:00Z'); // Dec 14 in Vancouver
const published = (meetups) => ({ status: 'published', meetups });
const event = (date, title, url) => ({ date, title, url });

test('Dec 12–14: keeps nine listings and the newest copy of the Feb 24 meetup', () => {
  const editions = [14, 13, 12].map((day) =>
    JSON.parse(readFileSync(new URL(`../content/editions/2026-12-${day}.json`, import.meta.url), 'utf8'))
  );
  const [latest] = editions;
  const meetups = upcomingEvents(editions, latest, 'meetups', now);
  assert.equal(upcomingEvents(editions, latest, 'events', now).length + meetups.length, 9);
  assert.deepEqual(meetups.filter(({ url }) => url === 'https://luma.com/vanai-2027-02'), [
    editions[1].meetups.find(({ url }) => url === 'https://luma.com/vanai-2027-02'),
  ]);
});

test('expires by the Vancouver day and carries forward only dated published entries', () => {
  const current = event('2026-12-14 · tonight', 'Still today');
  const undated = event('This week', 'Latest undated item');
  const latest = published([undated, current]);
  const editions = [
    { status: 'draft', meetups: [event('2026-12-16', 'Draft')] },
    latest,
    published([event('2026-12-13', 'Expired'), event('Soon', 'Old undated item')]),
  ];
  assert.deepEqual(upcomingEvents(editions, latest, 'meetups', now), [current, undated]);
  assert.deepEqual(upcomingEvents(editions, latest, 'meetups', new Date('2026-12-15T08:00:00Z')), [undated]);
});

test('deduplicates tracking variants without merging separate dates or ticket links', () => {
  const current = event('2026-12-16', 'Latest wording', 'https://example.com/meetup?id=1');
  const latest = published([current]);
  const anotherDate = event('2026-12-17', 'Next session', current.url);
  const anotherTicket = event('2026-12-16', 'Another event', 'https://example.com/meetup?id=2');
  const old = published([
    event('2026-12-16', 'Old wording', 'https://example.com/meetup/?utm_source=weekly&id=1'),
    anotherDate,
    anotherTicket,
  ]);
  assert.deepEqual(upcomingEvents([latest, old], latest, 'meetups', now), [current, anotherTicket, anotherDate]);
});

test('deduplicates linkless entries by normalized title and date', () => {
  const current = event('2026-12-16', 'Build night');
  const latest = published([current]);
  const old = published([event('2026-12-16', ' BUILD  NIGHT ', 'not a URL')]);
  assert.deepEqual(upcomingEvents([latest, old], latest, 'meetups', now), [current]);
});

test('preserves the latest sample fallback without pulling in other samples', () => {
  const sample = event('For example', 'Illustrative category');
  const latest = { status: 'sample', meetups: [sample] };
  const old = { status: 'sample', meetups: [event('2026-12-17', 'Old sample')] };
  assert.deepEqual(upcomingEvents([latest, old], latest, 'meetups', now), [sample]);
});

test('removes the Luma CTA parameter that duplicated December’s Vancouver AI meetup', () => {
  const current = event('2026-12-16', 'Newest listing', 'https://luma.com/dec-vanai');
  const latest = published([current]);
  const old = published([
    event('2026-12-16', 'Older listing', 'https://luma.com/dec-vanai?cta_id=upcoming-event-detail&utm_source=website'),
  ]);
  assert.deepEqual(upcomingEvents([latest, old], latest, 'meetups', now), [current]);
});
