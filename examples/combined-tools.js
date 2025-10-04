require("dotenv").config();
const OpenAI = require("openai");
const { Agent, AgentController } = require("../src/index");
const {
  serperSearch,
  calculate,
  getCurrentTime,
  formatDate,
  add,
  subtract,
} = require("../src/tools");

const client = new OpenAI({
  apiKey: process.env.OPENAI_API_KEY,
  baseURL: process.env.OPENAI_BASE_URL,
});

const controller = new AgentController(client);

const combinedAgent = new Agent({
  name: "CombinedToolsAssistant",
  model: "gpt-4o-mini",
  instructions: `You are an assistant that can combine multiple tools to solve complex problems:
  1. Search for information on the web
  2. Perform mathematical calculations
  3. Handle time and date operations
  4. Provide comprehensive answers using multiple data sources

  When solving problems, use the most appropriate tools and explain your reasoning.`,
  functions: [
    serperSearch,
    calculate,
    getCurrentTime,
    formatDate,
    add,
    subtract,
  ],
});

async function example1_TravelPlanning() {
  console.log("=== Example 1: Travel Planning ===\n");

  const messages = [
    {
      role: "user",
      content:
        "I'm planning a trip from New York to London. What's the time difference, and if I leave NYC at 8 PM EST, what time will I arrive in London (GMT)? Also calculate the flight time if the flight is 7 hours.",
    },
  ];

  const response = await controller.run(combinedAgent, messages);
  console.log(
    "Assistant:",
    response.messages[response.messages.length - 1].content
  );

  console.log(`\nCost: $${response.cost?.toFixed(4) || "0.0000"}`);
}

async function example2_FinancialPlanning() {
  console.log("\n=== Example 2: Financial Planning ===\n");

  const messages = [
    {
      role: "user",
      content:
        "I have $5000 to invest. If I put $3000 in stocks (expected 8% return) and $2000 in bonds (expected 4% return), calculate my total portfolio value after 5 years. Also show the breakdown.",
    },
  ];

  const response = await controller.run(combinedAgent, messages);
  console.log(
    "Assistant:",
    response.messages[response.messages.length - 1].content
  );

  console.log(`\nCost: $${response.cost?.toFixed(4) || "0.0000"}`);
}

async function example3_EventCoordination() {
  console.log("\n=== Example 3: Event Coordination ===\n");

  const messages = [
    {
      role: "user",
      content:
        "I need to coordinate a virtual meeting with participants in California (PST), New York (EST), and London (GMT). Find times that work for all between 9 AM and 5 PM in each timezone.",
    },
  ];

  const response = await controller.run(combinedAgent, messages);
  console.log(
    "Assistant:",
    response.messages[response.messages.length - 1].content
  );

  console.log(`\nCost: $${response.cost?.toFixed(4) || "0.0000"}`);
}

async function example4_DataAnalysis() {
  console.log("\n=== Example 4: Data Analysis ===\n");

  const messages = [
    {
      role: "user",
      content:
        "Analyze sales data: Q1: $150,000, Q2: $180,000, Q3: $165,000, Q4: $220,000. Calculate the average quarterly sales, total annual sales, and growth rate from Q1 to Q4.",
    },
  ];

  const response = await controller.run(combinedAgent, messages);
  console.log(
    "Assistant:",
    response.messages[response.messages.length - 1].content
  );

  console.log(`\nCost: $${response.cost?.toFixed(4) || "0.0000"}`);
}

async function example5_ResearchAndCalculate() {
  console.log("\n=== Example 5: Research + Calculation ===\n");

  const messages = [
    {
      role: "user",
      content:
        "Research the current price of Bitcoin and calculate how many Bitcoins I can buy with $1000. Also calculate the value in 1 year if Bitcoin grows 50% annually.",
    },
  ];

  const response = await controller.run(combinedAgent, messages);
  console.log(
    "Assistant:",
    response.messages[response.messages.length - 1].content.substring(0, 600) +
      "..."
  );

  console.log(`\nCost: $${response.cost?.toFixed(4) || "0.0000"}`);
}

async function main() {
  console.log("🔧 Combined Tools Assistant Examples");
  console.log("=" * 50);

  try {
    await example1_TravelPlanning();
    await example2_FinancialPlanning();
    await example3_EventCoordination();
    await example4_DataAnalysis();
    await example5_ResearchAndCalculate();

    console.log("\n" + "=" * 50);
    console.log("✅ All combined tools examples completed successfully!");
  } catch (error) {
    console.error("❌ Error running examples:", error.message);
    console.log("\nMake sure you have:");
    console.log("- OPENAI_API_KEY set in .env");
    console.log("- SERPER_API_KEY set in .env (for research examples)");
    console.log("- Valid OpenAI endpoint configured");
  }
}

main();
