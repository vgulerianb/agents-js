require("dotenv").config();
const OpenAI = require("openai");
const { Agent, AgentController, Result } = require("agents-js");
const { serperSearch, calculate, getCurrentTime } = require("agents-js/tools");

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

// Custom tool for weather analysis
function analyzeWeatherData({ location, temperature, conditions }) {
  /**
   * @param {string} location - Location name
   * @param {number} temperature - Temperature in Celsius
   * @param {string} conditions - Weather conditions
   * @description Analyze weather data and provide recommendations
   */
  let recommendation = "";
  let clothing = "";

  if (temperature < 0) {
    recommendation =
      "Very cold! Stay warm and avoid prolonged outdoor activities.";
    clothing = "Heavy winter coat, gloves, hat, and warm boots";
  } else if (temperature < 10) {
    recommendation = "Cold weather. Dress warmly for outdoor activities.";
    clothing = "Winter jacket, long pants, and closed shoes";
  } else if (temperature < 20) {
    recommendation = "Cool weather. Perfect for outdoor activities.";
    clothing = "Light jacket or sweater and comfortable shoes";
  } else if (temperature < 30) {
    recommendation = "Pleasant weather. Great for outdoor activities.";
    clothing = "Light clothing, t-shirt and shorts or light pants";
  } else {
    recommendation = "Hot weather. Stay hydrated and avoid peak sun hours.";
    clothing = "Light, breathable clothing, hat, and sunscreen";
  }

  return new Result({
    value: `Weather Analysis for ${location}:
Temperature: ${temperature}°C
Conditions: ${conditions}

Recommendation: ${recommendation}
Suggested Clothing: ${clothing}`,
  });
}

// Specialized agents
const weatherAgent = new Agent({
  name: "WeatherSpecialist",
  model: "gpt-4o-mini",
  instructions: `You are a weather specialist. When asked about weather:
  1. Use serperSearch to get current weather data
  2. Use analyzeWeatherData to provide detailed analysis and recommendations
  3. Always provide location-specific weather information`,
  functions: [serperSearch, analyzeWeatherData],
  description: "Expert in weather information and analysis",
});

const mathAgent = new Agent({
  name: "MathSpecialist",
  model: "gpt-4o-mini",
  instructions: `You are a mathematics specialist. When asked about calculations:
  1. Use the calculate tool for all mathematical operations
  2. Show your work step by step
  3. Provide clear explanations of the results`,
  functions: [calculate],
  description: "Expert in mathematical calculations and problem solving",
});

const timeAgent = new Agent({
  name: "TimeSpecialist",
  model: "gpt-4o-mini",
  instructions: `You are a time specialist. When asked about time:
  1. Use getCurrentTime for current time information
  2. Provide timezone-aware responses
  3. Help with time-related calculations and conversions`,
  functions: [getCurrentTime],
  description: "Expert in time zones and time-related information",
});

// Main coordinator agent
const coordinator = new Agent({
  name: "Assistant",
  model: "gpt-4o-mini",
  instructions: `You are a helpful assistant that routes requests to specialists:

  ROUTING RULES:
  - Weather questions (weather, temperature, forecast, climate) → transfer to "WeatherSpecialist"
  - Math questions (calculate, solve, compute, math) → transfer to "MathSpecialist"  
  - Time questions (time, clock, timezone, schedule) → transfer to "TimeSpecialist"
  - For other questions, respond directly

  Always explain why you're transferring to a specific specialist.
  Maintain conversation context and remember previous interactions.`,
  functions: [], // transferToAgent is automatically added
  subAgents: [weatherAgent, mathAgent, timeAgent],
});

async function runExample() {
  console.log("🤖 Multi-Agent System Example\n");

  const conversations = [
    {
      title: "Weather Query",
      messages: [
        { role: "user", content: "What's the weather like in Paris today?" },
      ],
    },
    {
      title: "Math Query",
      messages: [
        {
          role: "user",
          content: "Calculate 15% of 240 and add 50 to the result",
        },
      ],
    },
    {
      title: "Time Query",
      messages: [
        { role: "user", content: "What time is it in New York right now?" },
      ],
    },
  ];

  for (const conversation of conversations) {
    console.log(`=== ${conversation.title} ===`);

    try {
      const response = await controller.run(coordinator, conversation.messages);
      console.log(
        "🤖 Assistant:",
        response.messages[response.messages.length - 1].content
      );
      console.log(`💰 Cost: $${response.cost.toFixed(4)}\n`);
    } catch (error) {
      console.error("❌ Error:", error.message);
    }
  }

  console.log("✅ Multi-agent system example completed!");
  console.log("\nMake sure you have:");
  console.log("- OPENAI_API_KEY set in .env");
  console.log("- SERPER_API_KEY set in .env (for weather examples)");
  console.log("- Valid OpenAI endpoint configured");
}

// Export the agents for the UI
module.exports = { weatherAgent, mathAgent, timeAgent, coordinator };

runExample();
