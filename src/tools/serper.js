const { Result } = require("../types");

function serperSearch({ query, apiKey, context_variables }) {
  /**
   * @param {string} query - The search query
   * @param {string} apiKey - Serper API key (optional)
   * @description Search the web using Serper.dev API
   */
  const key = apiKey || 
              (context_variables?._controller?.getApiKey("serper")) || 
              process.env.SERPER_API_KEY;
  
  if (!key) {
    return new Result({
      value: "Error: Serper API key not provided. Set SERPER_API_KEY environment variable or pass apiKey parameter.",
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
    .catch((error) => {
      return new Result({
        value: `Error performing search: ${error.message}`,
      });
    });
}

module.exports = { serperSearch };

