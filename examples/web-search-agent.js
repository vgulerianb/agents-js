require("dotenv").config();
const OpenAI = require("openai");
const { Agent, AgentController } = require("../src/index");
const { serperSearch } = require("../src/tools");

const client = new OpenAI({
  apiKey: process.env.OPENAI_API_KEY,
  baseURL: process.env.OPENAI_BASE_URL,
});

const controller = new AgentController(client);

const searchAgent = new Agent({
  name: "SearchAssistant",
  model: "gpt-4o-mini",
  instructions:
    "You are a helpful search assistant. Use the search tool to find information on the web when needed. The search tool automatically falls back between Serper and Firecrawl if one API key is missing.",
  functions: [serperSearch],
});

async function main() {
  const messages = [
    { role: "user", content: "What are the latest developments in AI agents?" },
  ];

  console.log("Running search agent...\n");

  const response = await controller.run(
    searchAgent,
    messages,
    {},
    null,
    false,
    true
  );

  console.log("\n=== Response ===");
  console.log(response.messages[response.messages.length - 1].content);

  console.log("\n=== Token Usage ===");
  console.log(`Input tokens: ${response.tokenUsage.totalInputTokens}`);
  console.log(`Output tokens: ${response.tokenUsage.totalOutputTokens}`);
  console.log(`Total cost: $${response.tokenUsage.totalCost.toFixed(4)}`);
}

main().catch(console.error);
