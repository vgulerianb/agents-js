require("dotenv").config();
const { firecrawlScrape } = require("./src/tools");

async function testFirecrawlTool() {
  console.log("🌐 Testing Firecrawl Web Scraping Tool\n");

  try {
    console.log("Testing Firecrawl scrape on example.com...");
    const result = await firecrawlScrape({
      url: "https://example.com",
    });

    console.log("✅ Firecrawl scrape successful!");
    console.log("Content preview:", result.value.substring(0, 200) + "...");
  } catch (error) {
    console.error("❌ Firecrawl test failed:", error.message);
  }
}

testFirecrawlTool().catch(console.error);
