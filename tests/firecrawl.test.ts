import { describe, it, expect } from "vitest";
import { extractSectionLinks, selectTopSections } from "../src/lib/firecrawl";

describe("extractSectionLinks", () => {
  it("extracts absolute links from markdown", () => {
    const markdown = `
# Linear API Docs
- [Authentication](https://developers.linear.app/docs/auth)
- [Issues](https://developers.linear.app/docs/issues)
    `;
    const links = extractSectionLinks(markdown, "https://developers.linear.app");
    expect(links).toContain("https://developers.linear.app/docs/auth");
    expect(links).toContain("https://developers.linear.app/docs/issues");
  });

  it("resolves relative links against base URL", () => {
    const markdown = `[Getting Started](/docs/getting-started)`;
    const links = extractSectionLinks(markdown, "https://developers.linear.app/docs");
    expect(links).toContain("https://developers.linear.app/docs/getting-started");
  });

  it("deduplicates links", () => {
    const markdown = `
[Issues](https://api.example.com/issues)
[Issues](https://api.example.com/issues)
    `;
    const links = extractSectionLinks(markdown, "https://api.example.com");
    expect(links.filter((l) => l === "https://api.example.com/issues")).toHaveLength(1);
  });
});

describe("selectTopSections", () => {
  it("prioritizes auth sections", () => {
    const links = [
      "https://api.example.com/docs/webhooks",
      "https://api.example.com/docs/authentication",
      "https://api.example.com/docs/issues",
    ];
    const selected = selectTopSections(links, 2);
    expect(selected[0]).toContain("authentication");
  });

  it("filters out changelog and blog links", () => {
    const links = [
      "https://api.example.com/docs/changelog",
      "https://api.example.com/docs/blog",
      "https://api.example.com/docs/issues",
      "https://api.example.com/docs/teams",
    ];
    const selected = selectTopSections(links, 3);
    expect(selected).not.toContain("https://api.example.com/docs/changelog");
    expect(selected).not.toContain("https://api.example.com/docs/blog");
  });

  it("respects maxSections limit", () => {
    const links = [
      "https://api.example.com/docs/issues",
      "https://api.example.com/docs/teams",
      "https://api.example.com/docs/users",
      "https://api.example.com/docs/comments",
      "https://api.example.com/docs/labels",
    ];
    const selected = selectTopSections(links, 3);
    expect(selected.length).toBeLessThanOrEqual(3);
  });
});
