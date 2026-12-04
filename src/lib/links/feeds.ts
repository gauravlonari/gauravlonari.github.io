// Build-time feeds for cards that are hidden at launch: the latest YouTube
// video (the channel's public RSS, no key) and the GitHub contributions
// calendar. Parsing only; the page fetches, and keeps its cached values when
// a fetch or a parse fails. String parsing on purpose: no new dependency.

export type LatestVideo = { title: string; url: string; thumb: string; published: string };

const decode = (text: string) =>
  text
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'")
    .replace(/&amp;/g, '&');
const tag = (xml: string, re: RegExp) => re.exec(xml)?.[1]?.trim() ?? '';

/** The newest entry of a channel's Atom feed, or null. */
export function parseYoutubeFeed(xml: string): LatestVideo | null {
  const entry = /<entry>([\s\S]*?)<\/entry>/.exec(xml)?.[1];
  if (!entry) return null;
  const title = decode(tag(entry, /<title>([\s\S]*?)<\/title>/));
  const url = tag(entry, /<link[^>]*rel="alternate"[^>]*href="([^"]+)"/);
  const thumb = tag(entry, /<media:thumbnail[^>]*url="([^"]+)"/);
  const published = tag(entry, /<published>([^<]+)<\/published>/);
  if (!title || !/^https:\/\/www\.youtube\.com\/watch\?v=[\w-]+$/.test(url)) return null;
  return { title, url, thumb, published };
}

const LEVEL: Record<string, number> = {
  NONE: 0,
  FIRST_QUARTILE: 1,
  SECOND_QUARTILE: 1,
  THIRD_QUARTILE: 2,
  FOURTH_QUARTILE: 3,
};

/** GitHub's contribution calendar (GraphQL) as weeks of levels 0–3, or null. */
export function contributionLevels(json: unknown): number[][] | null {
  const weeks = (json as { data?: { user?: { contributionsCollection?: { contributionCalendar?: { weeks?: unknown } } } } })
    ?.data?.user?.contributionsCollection?.contributionCalendar?.weeks;
  if (!Array.isArray(weeks) || weeks.length === 0) return null;
  try {
    return weeks.map((week: { contributionDays: { contributionLevel: string }[] }) =>
      week.contributionDays.map((day) => LEVEL[day.contributionLevel] ?? 0)
    );
  } catch {
    return null;
  }
}
