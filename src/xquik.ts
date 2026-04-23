/**
 * Xquik X/Twitter search — supplementary social media source.
 *
 * When XQUIK_API_KEY is set, the research loop also searches X/Twitter
 * for each query, adding real-time perspectives alongside web results.
 *
 * $0.00015 per tweet read — 33x cheaper than the official X API.
 * SDK: https://www.npmjs.com/package/@xquik/tweetclaw
 */

function log(...args: any[]) {
  console.log(...args);
}

export const xquikEnabled = !!process.env.XQUIK_API_KEY;

interface XquikTweet {
  id: string;
  text: string;
  createdAt: string;
  likeCount: number;
  retweetCount: number;
  replyCount: number;
  viewCount: number;
  bookmarkCount: number;
  author: {
    id: string;
    username: string;
    name: string;
    verified: boolean;
  };
}

interface XquikSearchResponse {
  tweets: XquikTweet[];
  has_next_page: boolean;
  next_cursor: string | null;
}

/**
 * Search X/Twitter via Xquik and return results in Firecrawl-compatible format.
 * Each tweet becomes a markdown document with engagement context.
 */
export async function searchXquik(
  query: string,
  limit: number = 5,
): Promise<{ markdown: string; url: string }[]> {
  if (!process.env.XQUIK_API_KEY) return [];

  try {
    const params = new URLSearchParams({
      q: query,
      limit: String(Math.min(limit, 50)),
      queryType: 'Top',
    });

    const res = await fetch(
      `https://xquik.com/api/v1/x/tweets/search?${params}`,
      {
        headers: {
          'X-API-Key': process.env.XQUIK_API_KEY,
          Accept: 'application/json',
        },
        signal: AbortSignal.timeout(15_000),
      },
    );

    if (!res.ok) {
      log(`Xquik search returned ${res.status}, skipping social results`);
      return [];
    }

    const data: XquikSearchResponse = await res.json();
    log(`Xquik: found ${data.tweets.length} tweets for "${query}"`);

    return data.tweets.map(tweet => {
      const engagement = [
        tweet.likeCount > 0 ? `${tweet.likeCount} likes` : '',
        tweet.retweetCount > 0 ? `${tweet.retweetCount} retweets` : '',
        tweet.replyCount > 0 ? `${tweet.replyCount} replies` : '',
        tweet.viewCount > 0 ? `${tweet.viewCount} views` : '',
      ]
        .filter(Boolean)
        .join(', ');

      const date = tweet.createdAt
        ? new Date(tweet.createdAt).toLocaleDateString()
        : '';
      const verified = tweet.author.verified ? ' ✓' : '';

      const markdown = [
        `## @${tweet.author.username}${verified} (${tweet.author.name})`,
        date ? `*Posted ${date}*` : '',
        '',
        tweet.text,
        '',
        engagement ? `**Engagement:** ${engagement}` : '',
        '',
        `*Source: X/Twitter — this is a social media post, not a web article. Treat as a primary source reflecting real-time opinion/discussion.*`,
      ]
        .filter(line => line !== '')
        .join('\n');

      return {
        markdown,
        url: `https://x.com/${tweet.author.username}/status/${tweet.id}`,
      };
    });
  } catch (e: any) {
    log(`Xquik search error: ${e.message}, skipping social results`);
    return [];
  }
}
