import FirecrawlApp from "@mendable/firecrawl-js";

let _firecrawl: FirecrawlApp | null = null;

function getFirecrawl(): FirecrawlApp {
  if (!_firecrawl) {
    _firecrawl = new FirecrawlApp({
      apiKey: process.env.FIRECRAWL_API_KEY,
    });
  }
  return _firecrawl;
}

const LOW_VALUE_PATTERNS = [
  /changelog/i,
  /blog/i,
  /release-note/i,
  /pricing/i,
  /support/i,
  /contact/i,
  /about/i,
];

const HIGH_VALUE_PATTERNS = [
  /auth/i,
  /getting.?started/i,
  /quickstart/i,
  /overview/i,
];

export function extractSectionLinks(
  markdown: string,
  baseUrl: string
): string[] {
  const linkRegex = /\[([^\]]+)\]\(([^)]+)\)/g;
  const links: string[] = [];
  let match;

  while ((match = linkRegex.exec(markdown)) !== null) {
    const href = match[2];
    if (href.startsWith("http")) {
      links.push(href);
    } else if (href.startsWith("/")) {
      try {
        const base = new URL(baseUrl);
        links.push(`${base.origin}${href}`);
      } catch {
        // skip malformed URLs
      }
    }
  }

  return [...new Set(links)];
}

export function selectTopSections(links: string[], maxSections = 4): string[] {
  const filtered = links.filter(
    (link) => !LOW_VALUE_PATTERNS.some((p) => p.test(link))
  );

  const sorted = filtered.sort((a, b) => {
    const aHigh = HIGH_VALUE_PATTERNS.some((p) => p.test(a));
    const bHigh = HIGH_VALUE_PATTERNS.some((p) => p.test(b));
    if (aHigh && !bHigh) return -1;
    if (!aHigh && bHigh) return 1;
    return 0;
  });

  return sorted.slice(0, maxSections);
}

export async function scrape(url: string): Promise<string> {
  const result = await getFirecrawl().scrape(url, { formats: ["markdown"] });
  if (!result.markdown) {
    throw new Error(`Firecrawl returned no markdown for ${url}`);
  }
  return result.markdown;
}

export async function smartSample(docsUrl: string): Promise<string> {
  const indexContent = await scrape(docsUrl);

  const sectionLinks = extractSectionLinks(indexContent, docsUrl);

  if (sectionLinks.length === 0) {
    return indexContent;
  }

  const topLinks = selectTopSections(sectionLinks, 4);

  const sectionContents = await Promise.allSettled(
    topLinks.map((link) => scrape(link))
  );

  const sections = sectionContents
    .filter(
      (r): r is PromiseFulfilledResult<string> => r.status === "fulfilled"
    )
    .map((r) => r.value);

  const combined = [indexContent, ...sections].join("\n\n---\n\n");
  return combined.slice(0, 50000);
}
