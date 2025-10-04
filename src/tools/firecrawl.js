const { Result } = require("../types");

function firecrawlScrape({ url, apiKey, context_variables }) {
  /**
   * @param {string} url - The URL to scrape
   * @param {string} apiKey - Firecrawl API key (optional)
   * @description Scrape web pages using Firecrawl.dev API
   */
  const key = apiKey || 
              (context_variables?._controller?.getApiKey("firecrawl")) || 
              process.env.FIRECRAWL_API_KEY;
  
  if (!key) {
    return new Result({
      value: "Error: Firecrawl API key not provided. Set FIRECRAWL_API_KEY environment variable or pass apiKey parameter.",
    });
  }

  return fetch("https://api.firecrawl.dev/v0/scrape", {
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
        const content = data.data?.markdown || data.data?.html || data.data?.content;
        if (content) {
          const truncated = content.length > 5000 
            ? content.substring(0, 5000) + "\n...(truncated)"
            : content;
          return new Result({ 
            value: `Content from ${url}:\n\n${truncated}` 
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

function firecrawlCrawl({ url, apiKey, limit = 10, context_variables }) {
  /**
   * @param {string} url - The base URL to crawl
   * @param {string} apiKey - Firecrawl API key (optional)
   * @param {number} limit - Maximum number of pages to crawl
   * @description Crawl multiple pages from a website using Firecrawl.dev API
   */
  const key = apiKey || 
              (context_variables?._controller?.getApiKey("firecrawl")) || 
              process.env.FIRECRAWL_API_KEY;
  
  if (!key) {
    return new Result({
      value: "Error: Firecrawl API key not provided. Set FIRECRAWL_API_KEY environment variable or pass apiKey parameter.",
    });
  }

  return fetch("https://api.firecrawl.dev/v0/crawl", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${key}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      url: url,
      limit: limit,
      scrapeOptions: {
        formats: ["markdown"],
      },
    }),
  })
    .then((res) => res.json())
    .then((data) => {
      if (data.success) {
        return new Result({
          value: `Crawl job started for ${url}. Job ID: ${data.jobId}. Check status with this ID.`,
        });
      }
      return new Result({
        value: `Failed to start crawl: ${data.error || "Unknown error"}`,
      });
    })
    .catch((error) => {
      return new Result({
        value: `Error starting crawl: ${error.message}`,
      });
    });
}

module.exports = { firecrawlScrape, firecrawlCrawl };

