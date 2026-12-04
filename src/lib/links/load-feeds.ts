import { contributionLevels, parseYoutubeFeed, type LatestVideo } from './feeds';

// Off at launch: the cards that use these (latest video, GitHub graph) are
// hidden. Set LINKS_FETCH=1 on the build (the scheduled workflow) to switch
// on. Any failure keeps the cached value; the build never fails for a feed.

export type Feeds = { video: LatestVideo | null; contributions: number[][] | null };
type Options = {
  env: Record<string, string | undefined>;
  fetchFn: (url: string, init?: RequestInit) => Promise<{ ok: boolean; text(): Promise<string>; json?(): Promise<unknown> }>;
  cache: Feeds;
  channelId: string;
  githubUser?: string;
};

const CONTRIBUTIONS = `query($login:String!){user(login:$login){contributionsCollection{contributionCalendar{weeks{contributionDays{contributionLevel}}}}}}`;

export async function loadFeeds({ env, fetchFn, cache, channelId, githubUser = 'gauravlonari' }: Options): Promise<Feeds> {
  if (env.LINKS_FETCH !== '1') return cache;
  const feeds = { ...cache };
  if (channelId) {
    try {
      const res = await fetchFn(`https://www.youtube.com/feeds/videos.xml?channel_id=${channelId}`);
      if (res.ok) feeds.video = parseYoutubeFeed(await res.text()) ?? cache.video;
    } catch {
      // keep the cached video
    }
  }
  if (env.GITHUB_TOKEN) {
    try {
      const res = await fetchFn('https://api.github.com/graphql', {
        method: 'POST',
        headers: { Authorization: `bearer ${env.GITHUB_TOKEN}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({ query: CONTRIBUTIONS, variables: { login: githubUser } }),
      });
      if (res.ok) feeds.contributions = contributionLevels(JSON.parse(await res.text())) ?? cache.contributions;
    } catch {
      // keep the cached graph
    }
  }
  return feeds;
}
