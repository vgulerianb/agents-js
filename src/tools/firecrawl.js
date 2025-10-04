const { Result } = require("../types");

function firecrawlScrape({ url, context_variables }) {
  /**
   * @param {string} url - The URL to scrape
   * @description Scrape web pages using Firecrawl.dev API
   */
  const key =
    context_variables?._controller?.getApiKey("firecrawl") ||
    process.env.FIRECRAWL_API_KEY;

  if (!key) {
    return new Result({
      value:
        "Error: Firecrawl API key not provided. Set FIRECRAWL_API_KEY environment variable or configure key in AgentController.",
    });
  }

  return fetch("https://api.firecrawl.dev/v2/scrape", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${key}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      url: url,
      formats: ["markdown", "html"],
    }),
  })
    .then((res) => res.json())
    .then((data) => {
      if (data.success) {
        const content =
          data.data?.markdown || data.data?.html || data.data?.content;
        if (content) {
          const truncated =
            content.length > 5000
              ? content.substring(0, 5000) + "\n...(truncated)"
              : content;
          return new Result({
            value: `Content from ${url}:\n\n${truncated}`,
          });
        }
      }
      return new Result({
        value: `Failed to scrape ${url}: ${data.error || "Unknown error"}`,
      });
    })
    .catch((error) => {
      return new Result({
        value: `Error scraping webpage: ${error.message}`,
      });
    });
}

function firecrawlCrawl({ url, limit = 10, context_variables }) {
  /**
   * @param {string} url - The base URL to crawl
   * @param {number} limit - Maximum number of pages to crawl (default: 10)
   * @description Crawl multiple pages from a website using Firecrawl.dev v2 API
   */
  const key =
    context_variables?._controller?.getApiKey("firecrawl") ||
    process.env.FIRECRAWL_API_KEY;

  if (!key) {
    return new Result({
      value:
        "Error: Firecrawl API key not provided. Set FIRECRAWL_API_KEY environment variable or configure key in AgentController.",
    });
  }

  return new Result({
    value: `Crawl functionality for ${url} is currently experimental. Please use firecrawlScrape for individual pages instead.`,
  });
}

module.exports = { firecrawlScrape, firecrawlCrawl };
