require("dotenv").config();
const OpenAI = require("openai");
const { Agent, AgentController } = require("../src/index");
const { serperSearch, firecrawlScrape } = require("../src/tools");

const client = new OpenAI({
  apiKey: process.env.OPENAI_API_KEY,
  baseURL: process.env.OPENAI_BASE_URL,
});

const controller = new AgentController(client, {
  apiKeys: {
    serper: process.env.SERPER_API_KEY,
    firecrawl: process.env.FIRECRAWL_API_KEY,
  },
});

const agent = new Agent({
  name: "ResearchAssistant",
  model: "gpt-4o-mini",
  instructions: "You are a research assistant that can search the web and scrape content.",
  functions: [serperSearch, firecrawlScrape],
});

async function example1_UsingConfiguredKeys() {
  console.log("=== Example 1: Using Configured API Keys ===\n");

  const messages = [
    { role: "user", content: "Search for 'AI agents 2025' on the web" },
  ];

  const response = await controller.run(agent, messages);
  console.log("Response:", response.messages[response.messages.length - 1].content);
}

async function example2_SettingKeysAfterInit() {
  console.log("\n=== Example 2: Setting Keys After Initialization ===\n");

  const client2 = new OpenAI({
    apiKey: process.env.OPENAI_API_KEY,
    baseURL: process.env.OPENAI_BASE_URL,
  });
  const controller2 = new AgentController(client2);
  
  controller2.setApiKey("serper", process.env.SERPER_API_KEY);
  controller2.setApiKey("firecrawl", process.env.FIRECRAWL_API_KEY);

  console.log("API keys configured:");
  console.log("- Serper:", controller2.getApiKey("serper") ? "✓ Set" : "✗ Not set");
  console.log("- Firecrawl:", controller2.getApiKey("firecrawl") ? "✓ Set" : "✗ Not set");

  const messages = [
    { role: "user", content: "What are the latest AI trends?" },
  ];

  const response = await controller2.run(agent, messages);
  console.log("\nResponse:", response.messages[response.messages.length - 1].content);
}

async function example3_FallbackToEnvironment() {
  console.log("\n=== Example 3: Fallback to Environment Variables ===\n");
  
  const client3 = new OpenAI({
    apiKey: process.env.OPENAI_API_KEY,
    baseURL: process.env.OPENAI_BASE_URL,
  });
  const controller3 = new AgentController(client3);

  console.log("No API keys configured explicitly");
  console.log("Will automatically fall back to environment variables:");
  console.log("- SERPER_API_KEY");
  console.log("- FIRECRAWL_API_KEY");

  const messages = [
    { role: "user", content: "Search for information about quantum computing" },
  ];

  const response = await controller3.run(agent, messages);
  console.log("\nResponse:", response.messages[response.messages.length - 1].content);
}

async function example4_PerCallApiKeys() {
  console.log("\n=== Example 4: Per-Call API Keys (Override) ===\n");
  
  console.log("You can still pass API keys directly in tool calls");
  console.log("This overrides both controller and environment settings");
  
  const directKeyAgent = new Agent({
    name: "DirectKeyAgent",
    model: "gpt-4o-mini",
    instructions: "Use the provided API key in the function call.",
    functions: [serperSearch],
  });

  console.log("\nNote: Direct key passing would look like:");
  console.log('serperSearch({ query: "...", apiKey: "your-key-here" })');
}

async function main() {
  try {
    await example1_UsingConfiguredKeys();
    await example2_SettingKeysAfterInit();
    await example3_FallbackToEnvironment();
    await example4_PerCallApiKeys();

    console.log("\n=== Summary ===");
    console.log("API Key Priority (highest to lowest):");
    console.log("1. Direct parameter in tool call (apiKey: '...')");
    console.log("2. AgentController configured keys");
    console.log("3. Environment variables (SERPER_API_KEY, FIRECRAWL_API_KEY)");
    
  } catch (error) {
    console.error("Error:", error.message);
  }
}

main();

