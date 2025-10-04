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
      // Fallback to Firecrawl search if Serper fails
      if (firecrawlKey) {
        try {
          // Import firecrawlSearch dynamically to avoid circular dependency
          const { firecrawlSearch } = require("./firecrawl");
          const fallbackResults = await firecrawlSearch({
            query,
            context_variables,
          });
          return fallbackResults;
        } catch (fallbackError) {
          return new Result({
            value: `Serper search failed: ${error.message}. Firecrawl search fallback also failed: ${fallbackError.message}`,
          });
        }
      }

      return new Result({
        value: `Error performing search: ${error.message}`,
      });
    });
}

module.exports = { serperSearch };
