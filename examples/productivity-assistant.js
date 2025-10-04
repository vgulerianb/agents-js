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

const productivityAgent = new Agent({
  name: "ProductivityAssistant",
  model: "gpt-4o-mini",
  instructions: `You are a productivity assistant that helps with:
  1. Time management and scheduling across timezones (use getCurrentTime and formatDate tools)
  2. Financial calculations and budgeting (use calculate tool)
  3. Research for business decisions (use serperSearch tool)
  4. Meeting planning and coordination

  ALWAYS use the appropriate tools:
  - For time/timezone questions, use getCurrentTime
  - For calculations, use calculate
  - For research, use serperSearch

  Provide practical, actionable advice with clear calculations and reasoning.`,
  functions: [serperSearch, calculate, getCurrentTime, formatDate],
});

async function example1_MeetingScheduler() {
  console.log("=== Example 1: International Meeting Scheduler ===\n");

  const messages = [
    {
      role: "user",
      content:
        "I need to schedule a meeting with team members in New York (EST), London (GMT), and Tokyo (JST). Find a time that works for all three timezones between 9 AM and 5 PM local time.",
    },
  ];

  const response = await controller.run(productivityAgent, messages);
  console.log(
    "Assistant:",
    response.messages[response.messages.length - 1].content
  );

  console.log(`\nCost: $${response.cost?.toFixed(4) || "0.0000"}`);
}

async function example2_BudgetCalculator() {
  console.log("\n=== Example 2: Project Budget Calculator ===\n");

  const messages = [
    {
      role: "user",
      content:
        "Calculate the total cost for a 3-month project with: 2 developers at $80/hour for 40 hours/week, 1 designer at $60/hour for 30 hours/week, and $5000 in tools/equipment. Include 20% contingency.",
    },
  ];

  const response = await controller.run(productivityAgent, messages);
  console.log(
    "Assistant:",
    response.messages[response.messages.length - 1].content
  );

  console.log(`\nCost: $${response.cost?.toFixed(4) || "0.0000"}`);
}

async function example3_MarketResearch() {
  console.log("\n=== Example 3: Market Research ===\n");

  const messages = [
    {
      role: "user",
      content:
        "Research the current market size for electric vehicles in the US. What are the projected growth rates for the next 5 years?",
    },
  ];

  const response = await controller.run(productivityAgent, messages);
  console.log(
    "Assistant:",
    response.messages[response.messages.length - 1].content.substring(0, 500) +
      "..."
  );

  console.log(`\nCost: $${response.cost?.toFixed(4) || "0.0000"}`);
}

async function example4_TimeTracking() {
  console.log("\n=== Example 4: Time Tracking Analysis ===\n");

  const messages = [
    {
      role: "user",
      content:
        "I worked on a project for 2 hours today, 3.5 hours yesterday, and 1.5 hours the day before. Calculate my total hours and average daily hours. If my hourly rate is $75, what's my total earnings?",
    },
  ];

  const response = await controller.run(productivityAgent, messages);
  console.log(
    "Assistant:",
    response.messages[response.messages.length - 1].content
  );

  console.log(`\nCost: $${response.cost?.toFixed(4) || "0.0000"}`);
}

async function example5_InvestmentAnalysis() {
  console.log("\n=== Example 5: Investment Analysis ===\n");

  const messages = [
    {
      role: "user",
      content:
        "Compare investing $10,000 in stocks vs bonds. If stocks return 8% annually and bonds return 4% annually, calculate the difference after 10 years using compound interest.",
    },
  ];

  const response = await controller.run(productivityAgent, messages);
  console.log(
    "Assistant:",
    response.messages[response.messages.length - 1].content
  );

  console.log(`\nCost: $${response.cost?.toFixed(4) || "0.0000"}`);
}

async function main() {
  console.log("💼 Productivity Assistant Examples");
  console.log("=" * 50);

  try {
    await example1_MeetingScheduler();
    await example2_BudgetCalculator();
    await example3_MarketResearch();
    await example4_TimeTracking();
    await example5_InvestmentAnalysis();

    console.log("\n" + "=" * 50);
    console.log("✅ All productivity examples completed successfully!");
  } catch (error) {
    console.error("❌ Error running examples:", error.message);
    console.log("\nMake sure you have:");
    console.log("- OPENAI_API_KEY set in .env");
    console.log("- SERPER_API_KEY set in .env (for market research)");
    console.log("- Valid OpenAI endpoint configured");
  }
}

main();
