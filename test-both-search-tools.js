require("dotenv").config();
const { serperSearch, firecrawlSearch } = require("./src/tools");

async function testBothSearchTools() {
  console.log("🔍 Testing Both Search Tools\n");

  try {
    console.log("Available API Keys:");
    console.log(
      "- SERPER_API_KEY:",
      process.env.SERPER_API_KEY ? "✓ Set" : "✗ Empty"
    );
    console.log(
      "- FIRECRAWL_API_KEY:",
      process.env.FIRECRAWL_API_KEY ? "✓ Set" : "✗ Empty"
    );

    console.log("\n1. Testing Firecrawl Search directly...");
    const firecrawlResult = await firecrawlSearch({
      query: "test query",
    });
    console.log(
      "✅ Firecrawl search result:",
      firecrawlResult.value.substring(0, 100) + "..."
    );

    console.log("\n2. Testing Serper Search with fallback...");
    const serperResult = await serperSearch({
      query: "test query",
    });
    console.log(
      "✅ Serper search result:",
      serperResult.value.substring(0, 100) + "..."
    );
  } catch (error) {
    console.error("❌ Test failed:", error.message);
  }
}

testBothSearchTools().catch(console.error);
