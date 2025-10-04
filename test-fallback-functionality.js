require("dotenv").config();
const { serperSearch } = require("./src/tools");

async function testFallbackFunctionality() {
  console.log("🔄 Testing Serper → Firecrawl Fallback\n");

  try {
    console.log(
      "Testing search for 'AI agents' (should fallback to Firecrawl since Serper key is empty)..."
    );
    const result = await serperSearch({
      query: "AI agents",
    });

    console.log("✅ Search successful via fallback!");
    console.log("Result preview:", result.value.substring(0, 200) + "...");
  } catch (error) {
    console.error("❌ Fallback test failed:", error.message);
  }
}

testFallbackFunctionality().catch(console.error);
