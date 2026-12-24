// Sorts deck views into who most likely made them:
//   own    - the admin checking a link
//   auto   - most likely an e-mail security scanner opening the link
//   person - everyone else
// Scanners look like Chrome on Windows and run the page's JavaScript, so the
// user agent alone cannot tell them apart. This is a best guess, and the admin
// page shows it as one.

const MOBILE = /Mobi|Android|iPhone|iPad/i;

// Views recorded before `human_input` existed: 15-50 seconds on the first page
// and nothing after it.
function looksLikeScan(view) {
  if (MOBILE.test(view.user_agent || '')) return false;
  const later = (view.deck_view_pages || []).some((p) => p.page > 1 && p.seconds > 0);
  return view.max_page <= 2 && !later && view.total_seconds >= 15 && view.total_seconds <= 50;
}

// Returns a Map of view id -> 'own' | 'auto' | 'person'.
export function classifyViews(links) {
  const all = links.flatMap((link) =>
    (link.deck_views || []).map((view) => ({ view, company: link.recipient_company || link.id }))
  );
  const device = (v) => `${v.ip_hash}|${v.user_agent}`;
  const ownDevices = new Set(all.filter(({ view }) => view.is_own && view.ip_hash).map(({ view }) => device(view)));
  const isOwn = (v) => v.is_own || (v.ip_hash && ownDevices.has(device(v)));

  const companiesByIp = new Map();
  for (const { view, company } of all) {
    if (!view.ip_hash || isOwn(view)) continue;
    if (!companiesByIp.has(view.ip_hash)) companiesByIp.set(view.ip_hash, new Set());
    companiesByIp.get(view.ip_hash).add(company);
  }

  const kinds = new Map();
  for (const { view } of all) {
    let kind = 'person';
    if (isOwn(view)) kind = 'own';
    else if (view.human_input === false) {
      // On a phone, someone can read the first page without touching it.
      if (!MOBILE.test(view.user_agent || '')) kind = 'auto';
    } else if (view.human_input == null) {
      const sharedIp = (companiesByIp.get(view.ip_hash)?.size ?? 0) > 1;
      if (sharedIp || looksLikeScan(view)) kind = 'auto';
    }
    kinds.set(view.id, kind);
  }
  return kinds;
}
