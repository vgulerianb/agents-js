require("dotenv").config();
const OpenAI = require("openai");
const { Agent, AgentController } = require("./src/index");
const { serperSearch, getCurrentTime, calculate } = require("./src/tools");

const client = new OpenAI({
  apiKey: process.env.OPENAI_API_KEY,
  baseURL: process.env.OPENAI_BASE_URL,
});

const controller = new AgentController(client, { debug: true });

const testAgent = new Agent({
  name: "TestAgent",
  model: "gpt-4o-mini",
  instructions: `You are a helpful assistant. When asked about current weather, you MUST use the serperSearch tool to find real-time weather information. When asked about time, use the getCurrentTime tool. When asked about calculations, use the calculate tool.

  For weather questions, always call serperSearch with the city name.
  For time questions, always call getCurrentTime with the timezone.
  For math questions, always call calculate with the expression.`,
  functions: [serperSearch, getCurrentTime, calculate],
});

async function testToolCalling() {
  console.log("🔧 Testing Tool Calling\n");

  const messages = [
    { role: "user", content: "What's the current weather in New York City?" },
  ];

  try {
    const response = await controller.run(
      testAgent,
      messages,
      {},
      null,
      false,
      true
    );

    console.log("\n📋 Response Messages:");
    response.messages.forEach((msg, idx) => {
      console.log(`\n${idx + 1}. ${msg.role}: ${msg.content}`);
      if (msg.tool_calls) {
        console.log(`   Tool calls:`, JSON.stringify(msg.tool_calls, null, 2));
      }
    });

    console.log(`\n💰 Cost: $${response.cost?.toFixed(4) || "0.0000"}`);
  } catch (error) {
    console.error("❌ Error:", error.message);
  }
}

testToolCalling().catch(console.error);
