require("dotenv").config();
const OpenAI = require("openai");
const { Agent, AgentController } = require("../src/index");
const {
  serperSearch,
  getCurrentTime,
  calculate,
  firecrawlSearch,
} = require("../src/tools");

const client = new OpenAI({
  apiKey: process.env.OPENAI_API_KEY,
  baseURL: process.env.OPENAI_BASE_URL,
});

const controller = new AgentController(client);

const weatherAgent = new Agent({
  name: "WeatherAssistant",
  model: "gpt-4o-mini",
  instructions: `You are a helpful weather assistant. You can:
  1. Search for current weather conditions using web search
  2. Get current time for any timezone
  3. Perform weather-related calculations (temperature conversions, etc.)

  When users ask about weather, ALWAYS use the serperSearch tool first to get current information.
  For time questions, use getCurrentTime tool.
  For calculations, use calculate tool.

  Always provide accurate, up-to-date information and explain your calculations clearly.`,
  functions: [firecrawlSearch, getCurrentTime, calculate],
});

async function example1_CurrentWeather() {
  console.log("=== Example 1: Current Weather in New York ===\n");

  const messages = [
    { role: "user", content: "What's the current weather in Bangalore?" },
  ];

  const response = await controller.run(weatherAgent, messages);
  console.log(
    "Assistant:",
    response.messages[response.messages.length - 1].content
  );

  console.log(`\nCost: $${response.cost?.toFixed(4) || "0.0000"}`);
}

async function example2_TimezoneConversion() {
  console.log("\n=== Example 2: Timezone Conversion ===\n");

  const messages = [
    { role: "user", content: "What time is it in Tokyo, Japan right now?" },
  ];

  const response = await controller.run(weatherAgent, messages);
  console.log(
    "Assistant:",
    response.messages[response.messages.length - 1].content
  );

  console.log(`\nCost: $${response.cost?.toFixed(4) || "0.0000"}`);
}

async function example3_TemperatureConversion() {
  console.log("\n=== Example 3: Temperature Conversion ===\n");

  const messages = [
    {
      role: "user",
      content:
        "Convert 25°C to Fahrenheit and tell me if that's comfortable weather.",
    },
  ];

  const response = await controller.run(weatherAgent, messages);
  console.log(
    "Assistant:",
    response.messages[response.messages.length - 1].content
  );

  console.log(`\nCost: $${response.cost?.toFixed(4) || "0.0000"}`);
}

async function example4_WeatherComparison() {
  console.log("\n=== Example 4: Weather Comparison ===\n");

  const messages = [
    {
      role: "user",
      content:
        "Compare the current weather in London and Paris. Which city is warmer?",
    },
  ];

  const response = await controller.run(weatherAgent, messages);
  console.log(
    "Assistant:",
    response.messages[response.messages.length - 1].content
  );

  console.log(`\nCost: $${response.cost?.toFixed(4) || "0.0000"}`);
}

async function example5_WeatherPlanning() {
  console.log("\n=== Example 5: Weather Planning ===\n");

  const messages = [
    {
      role: "user",
      content:
        "I'm planning a trip to Miami next week. Based on current weather patterns, should I pack light summer clothes or prepare for cooler weather?",
    },
  ];

  const response = await controller.run(weatherAgent, messages);
  console.log(
    "Assistant:",
    response.messages[response.messages.length - 1].content
  );

  console.log(`\nCost: $${response.cost?.toFixed(4) || "0.0000"}`);
}

async function main() {
  console.log("🌤️  Weather Assistant Examples");
  console.log("=" * 50);

  try {
    await example1_CurrentWeather();
    await example2_TimezoneConversion();
    await example3_TemperatureConversion();
    await example4_WeatherComparison();
    await example5_WeatherPlanning();

    console.log("\n" + "=" * 50);
    console.log("✅ All weather examples completed successfully!");
  } catch (error) {
    console.error("❌ Error running examples:", error.message);
    console.log("\nMake sure you have:");
    console.log("- OPENAI_API_KEY set in .env");
    console.log("- SERPER_API_KEY set in .env (for web search)");
    console.log("- Valid OpenAI endpoint configured");
  }
}

main();
