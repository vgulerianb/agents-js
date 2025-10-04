require("dotenv").config();
const OpenAI = require("openai");
const { Agent, AgentController } = require("../src/index");
const {
  serperSearch,
  calculate,
  getCurrentTime,
  formatDate,
} = require("../src/tools");

const client = new OpenAI({
  apiKey: process.env.OPENAI_API_KEY,
  baseURL: process.env.OPENAI_BASE_URL,
});

const controller = new AgentController(client);

const researchAgent = new Agent({
  name: "ResearchAssistant",
  model: "gpt-4o-mini",
  instructions: `You are a comprehensive research assistant. You can:
  1. Search the web for current information and news (use serperSearch tool)
  2. Perform calculations and data analysis (use calculate tool)
  3. Get current time and format dates (use getCurrentTime and formatDate tools)
  4. Provide detailed, well-researched answers

  When researching topics, ALWAYS use the serperSearch tool first to get current information.
  For calculations, use the calculate tool.
  For time/date operations, use getCurrentTime and formatDate tools.

  Always:
  - Use current, reliable sources
  - Cross-reference information when possible
  - Explain your methodology
  - Provide context and implications`,
  functions: [serperSearch, calculate, getCurrentTime, formatDate],
});

async function example1_TechResearch() {
  console.log("=== Example 1: Technology Research ===\n");

  const messages = [
    {
      role: "user",
      content:
        "Research the latest developments in quantum computing. What are the key breakthroughs in 2024-2025 and their potential impact?",
    },
  ];

  const response = await controller.run(researchAgent, messages);
  console.log(
    "Assistant:",
    response.messages[response.messages.length - 1].content.substring(0, 500) +
      "..."
  );

  console.log(`\nCost: $${response.cost?.toFixed(4) || "0.0000"}`);
}

async function example2_DataAnalysis() {
  console.log("\n=== Example 2: Data Analysis ===\n");

  const messages = [
    {
      role: "user",
      content:
        "Calculate compound interest for $10,000 invested at 7% annual interest for 10 years. Also show the year-by-year breakdown.",
    },
  ];

  const response = await controller.run(researchAgent, messages);
  console.log(
    "Assistant:",
    response.messages[response.messages.length - 1].content
  );

  console.log(`\nCost: $${response.cost?.toFixed(4) || "0.0000"}`);
}

async function example3_EventPlanning() {
  console.log("\n=== Example 3: Event Planning ===\n");

  const messages = [
    {
      role: "user",
      content:
        "I'm planning a conference in San Francisco for 200 people. Calculate the estimated costs for venue ($50-100/person), catering ($25-40/person), and AV equipment ($500-1000 total). Provide a budget range.",
    },
  ];

  const response = await controller.run(researchAgent, messages);
  console.log(
    "Assistant:",
    response.messages[response.messages.length - 1].content
  );

  console.log(`\nCost: $${response.cost?.toFixed(4) || "0.0000"}`);
}

async function example4_CurrentEvents() {
  console.log("\n=== Example 4: Current Events Analysis ===\n");

  const messages = [
    {
      role: "user",
      content:
        "What's happening with the US presidential election right now? Provide current polling data, key candidates, and recent developments.",
    },
  ];

  const response = await controller.run(researchAgent, messages);
  console.log(
    "Assistant:",
    response.messages[response.messages.length - 1].content.substring(0, 500) +
      "..."
  );

  console.log(`\nCost: $${response.cost?.toFixed(4) || "0.0000"}`);
}

async function example5_MultiToolResearch() {
  console.log("\n=== Example 5: Multi-Tool Research Project ===\n");

  const messages = [
    {
      role: "user",
      content:
        "Research renewable energy trends. Calculate the growth rate if solar capacity doubles every 3 years, and check current time in major renewable energy markets (US, China, EU).",
    },
  ];

  const response = await controller.run(researchAgent, messages);
  console.log(
    "Assistant:",
    response.messages[response.messages.length - 1].content.substring(0, 600) +
      "..."
  );

  console.log(`\nCost: $${response.cost?.toFixed(4) || "0.0000"}`);
}

async function main() {
  console.log("🔬 Research Assistant Examples");
  console.log("=" * 50);

  try {
    await example1_TechResearch();
    await example2_DataAnalysis();
    await example3_EventPlanning();
    await example4_CurrentEvents();
    await example5_MultiToolResearch();

    console.log("\n" + "=" * 50);
    console.log("✅ All research examples completed successfully!");
  } catch (error) {
    console.error("❌ Error running examples:", error.message);
    console.log("\nMake sure you have:");
    console.log("- OPENAI_API_KEY set in .env");
    console.log("- SERPER_API_KEY set in .env (for web research)");
    console.log("- Valid OpenAI endpoint configured");
  }
}

main();
