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

// Custom tool example
function getRandomJoke({ category = "general" }) {
  /**
   * @param {string} category - Joke category (general, programming, science)
   * @description Get a random joke from the specified category
   */
  const jokes = {
    general: [
      "Why don't scientists trust atoms? Because they make up everything!",
      "Why did the scarecrow win an award? He was outstanding in his field!",
      "What do you call a fake noodle? An impasta!",
    ],
    programming: [
      "Why do programmers prefer dark mode? Because light attracts bugs!",
      "How many programmers does it take to change a light bulb? None, that's a hardware problem!",
      "Why did the programmer quit his job? He didn't get arrays!",
    ],
    science: [
      "Why don't scientists trust atoms? Because they make up everything!",
      "What did the scientist say when he found 2 atoms of helium? HeHe!",
      "Why did the physics teacher break up with the biology teacher? There was no chemistry!",
    ],
  };

  const categoryJokes = jokes[category] || jokes.general;
  const randomJoke =
    categoryJokes[Math.floor(Math.random() * categoryJokes.length)];

  return new Result({
    value: `Here's a ${category} joke: ${randomJoke}`,
  });
}

const agent = new Agent({
  name: "HelpfulAssistant",
  model: "gpt-4o-mini",
  instructions: `You are a helpful assistant with multiple capabilities:
  - Use serperSearch for web searches and current information
  - Use calculate for mathematical operations
  - Use getCurrentTime for time-related questions
  - Use getRandomJoke to tell jokes when users ask for humor

  Always be friendly and helpful. When users ask for jokes, use the getRandomJoke tool.`,
  functions: [serperSearch, calculate, getCurrentTime, getRandomJoke],
});

// Export the agent for the UI
module.exports = { agent };

async function runExample() {
  console.log("🤖 Basic Agent Example\n");

  const messages = [
    { role: "user", content: "What's the current weather in Tokyo?" },
  ];

  try {
    const response = await controller.run(agent, messages);
    console.log(
      "🤖 Assistant:",
      response.messages[response.messages.length - 1].content
    );
    console.log(`💰 Cost: $${response.cost.toFixed(4)}\n`);

    // Follow-up question
    const followUpMessages = [
      ...messages,
      ...response.messages,
      { role: "user", content: "Now tell me a programming joke!" },
    ];

    const followUpResponse = await controller.run(agent, followUpMessages);
    console.log(
      "🤖 Assistant:",
      followUpResponse.messages[followUpResponse.messages.length - 1].content
    );
    console.log(`💰 Total Cost: $${followUpResponse.cost.toFixed(4)}`);
  } catch (error) {
    console.error("❌ Error:", error.message);
    console.log("\nMake sure you have:");
    console.log("- OPENAI_API_KEY set in .env");
    console.log("- SERPER_API_KEY set in .env (for weather examples)");
    console.log("- Valid OpenAI endpoint configured");
  }
}

runExample();
