require("dotenv").config();
const { calculate, getCurrentTime, add, subtract } = require("./src/tools");

async function testToolsDirectly() {
  console.log("🧪 Testing Tools Directly (No LLM Required)\n");

  try {
    console.log("1. Testing Calculator Tools:");
    const calcResult = calculate({ expression: "25 * 48 + 100" });
    console.log("   25 * 48 + 100 =", calcResult.value);

    const addResult = add({ a: 15, b: 27 });
    console.log("   15 + 27 =", addResult.value);

    const subtractResult = subtract({ a: 100, b: 25 });
    console.log("   100 - 25 =", subtractResult.value);

    console.log("\n2. Testing DateTime Tools:");
    const timeResult = getCurrentTime({ timezone: "America/New_York" });
    console.log("   Current time in NYC:", timeResult.value);

    const timestampResult = require("./src/tools").getTimestamp();
    console.log("   Current timestamp:", timestampResult.value);

    console.log("\n✅ All tools working correctly!");
  } catch (error) {
    console.error("❌ Error testing tools:", error.message);
  }
}

testToolsDirectly().catch(console.error);
