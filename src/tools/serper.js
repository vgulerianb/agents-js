const { Result } = require("../types");

function serperSearch({ query, context_variables }) {
  /**
   * @param {string} query - The search query
   * @description Search the web using Serper.dev API with automatic fallback to Firecrawl
   */
  const key =
    context_variables?._controller?.getApiKey("serper") ||
    process.env.SERPER_API_KEY;

  const firecrawlKey =
    context_variables?._controller?.getApiKey("firecrawl") ||
    process.env.FIRECRAWL_API_KEY;

  if (!key && !firecrawlKey) {
    return new Result({
      value:
        "Error: No API keys found for web search. Set SERPER_API_KEY or FIRECRAWL_API_KEY environment variables or configure keys in AgentController.",
    });
  }

  return fetch("https://google.serper.dev/search", {
    method: "POST",
    headers: {
      "X-API-KEY": key,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ q: query }),
  })
    .then((res) => res.json())
    .then((data) => {
      const results = [];

      if (data.knowledgeGraph) {
        results.push(`Knowledge Graph: ${data.knowledgeGraph.title}`);
        if (data.knowledgeGraph.description) {
          results.push(data.knowledgeGraph.description);
        }
      }

      if (data.organic && data.organic.length > 0) {
        results.push("\nTop Results:");
        data.organic.slice(0, 5).forEach((item, idx) => {
          results.push(`${idx + 1}. ${item.title}`);
          results.push(`   ${item.snippet}`);
          results.push(`   URL: ${item.link}`);
        });
      }

      if (data.peopleAlsoAsk && data.peopleAlsoAsk.length > 0) {
        results.push("\nPeople Also Ask:");
        data.peopleAlsoAsk.slice(0, 3).forEach((item) => {
          results.push(`Q: ${item.question}`);
          results.push(`A: ${item.snippet}`);
        });
      }

      return new Result({ value: results.join("\n") });
    })
    .catch(async (error) => {
      // Fallback to Firecrawl if Serper fails
      if (firecrawlKey) {
        try {
          const fallbackResults = await fallbackToFirecrawl(
            query,
            firecrawlKey
          );
          return fallbackResults;
        } catch (fallbackError) {
          return new Result({
            value: `Serper search failed: ${error.message}. Firecrawl fallback also failed: ${fallbackError.message}`,
          });
        }
      }

      return new Result({
        value: `Error performing search: ${error.message}`,
      });
    });
}

async function fallbackToFirecrawl(query, firecrawlKey) {
  // Use Firecrawl to search by scraping Google or similar search results
  // For demo purposes, we'll search for the query on a search engine and scrape results
  const searchUrl = `https://www.google.com/search?q=${encodeURIComponent(
    query
  )}`;

  return fetch("https://api.firecrawl.dev/v2/scrape", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${firecrawlKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      url: searchUrl,
      formats: ["markdown"],
    }),
  })
    .then((res) => res.json())
    .then((data) => {
      if (data.success && data.data?.markdown) {
        const content = data.data.markdown;

        // Extract search results from the scraped Google page
        const results = [];

        // Look for search result snippets in the markdown
        const lines = content.split("\n");
        let currentResult = null;

        for (const line of lines) {
          if (line.includes("**") && line.length < 100) {
            // This might be a title
            if (currentResult) {
              results.push(currentResult);
            }
            currentResult = { title: line.replace(/\*\*/g, ""), snippet: "" };
          } else if (
            currentResult &&
            line.trim() &&
            !line.startsWith("[") &&
            !line.startsWith("http")
          ) {
            // This might be a snippet
            currentResult.snippet = line.trim();
          }
        }

        if (currentResult) {
          results.push(currentResult);
        }

        if (results.length > 0) {
          const formattedResults = results.slice(0, 5).map((result, idx) => {
            return `${idx + 1}. ${result.title}\n   ${result.snippet}`;
          });

          return new Result({
            value: `Web search results (via Firecrawl):\n\n${formattedResults.join(
              "\n\n"
            )}`,
          });
        }
      }

      return new Result({
        value: `Firecrawl fallback failed: ${
          data.error || "No content extracted"
        }`,
      });
    })
    .catch((error) => {
      return new Result({
        value: `Firecrawl fallback error: ${error.message}`,
      });
    });
}

module.exports = { serperSearch };
