require("dotenv").config();
const OpenAI = require("openai");
const { Agent, AgentController, Result } = require("./src/index");
const {
  serperSearch,
  calculate,
  getCurrentTime,
  firecrawlSearch,
} = require("./src/tools");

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

// Custom tool for testing
function getRandomFact({ topic = "general" }) {
  /**
   * @param {string} topic - Topic for the random fact
   * @description Get a random fact about a specific topic
   */
  const facts = {
    general: [
      "The human brain contains approximately 86 billion neurons.",
      "A group of flamingos is called a 'flamboyance'.",
      "Honey never spoils - archaeologists have found edible honey in ancient Egyptian tombs.",
      "The shortest war in history lasted only 38-45 minutes.",
      "Octopuses have three hearts and blue blood.",
    ],
    science: [
      "Light travels at 299,792,458 meters per second in a vacuum.",
      "The human body produces 25 million new cells every second.",
      "A single cloud can weigh more than a million pounds.",
      "There are more atoms in a glass of water than glasses of water in all the oceans.",
      "The sun converts 4 million tons of matter into energy every second.",
    ],
    technology: [
      "The first computer bug was an actual bug - a moth found trapped in a Harvard Mark II computer in 1947.",
      "The term 'WiFi' doesn't actually stand for anything - it's just a trademarked term.",
      "The first domain name ever registered was symbolics.com on March 15, 1985.",
      "A single Google search uses 1,000 computers in 0.2 seconds to retrieve an answer.",
      "The first email was sent in 1971 by Ray Tomlinson to himself.",
    ],
  };

  const topicFacts = facts[topic] || facts.general;
  const randomFact = topicFacts[Math.floor(Math.random() * topicFacts.length)];

  return new Result({
    value: `Here's a random ${topic} fact: ${randomFact}`,
  });
}

// Test agent with multiple tools
const testAgent = new Agent({
  name: "TestAgent",
  model: "gpt-4o-mini",
  instructions: `You are a helpful test agent with multiple capabilities:

  CRITICAL: Always use your tools when appropriate:
  - Use getRandomFact for random facts
  - Use serperSearch for web searches
  - Use calculate for mathematical operations
  - Use getCurrentTime for time-related questions

  Be friendly and helpful. Use the tools directly without asking for confirmation.`,
  functions: [getRandomFact, serperSearch, calculate, getCurrentTime],
  description: "A test agent with multiple tools for demonstration",
});

// Math specialist agent
const mathAgent = new Agent({
  name: "MathAgent",
  model: "gpt-4o-mini",
  instructions: `You are a mathematics specialist. You MUST use your tools when asked about math:

  CRITICAL: Always use the calculate tool for mathematical operations.
  
  Process:
  1. IMMEDIATELY call calculate with the mathematical expression
  2. Show the result clearly
  3. Explain the calculation if needed
  
  Do NOT ask for confirmation - use the tool directly.`,
  functions: [calculate],
  description: "Expert in mathematical calculations",
});

// Time specialist agent
const timeAgent = new Agent({
  name: "TimeAgent",
  model: "gpt-4o-mini",
  instructions: `You are a time specialist. You MUST use your tools when asked about time:

  CRITICAL: Always use getCurrentTime tool when asked about current time.
  
  Process:
  1. IMMEDIATELY call getCurrentTime with appropriate timezone
  2. Provide the current time information
  3. Help with timezone conversions if needed
  
  Do NOT ask for timezone - use default timezone if not specified.`,
  functions: [getCurrentTime],
  description: "Expert in time and timezone information",
});

// Custom agent for UI testing
const uiAgent = new Agent({
  name: "UIAgent",
  model: "gpt-4o-mini",
  instructions: `Be friendly, helpful, and engaging. Use the tools directly without asking for confirmation.
  Provide interesting and useful responses.`,
  functions: [getRandomFact, firecrawlSearch, calculate, getCurrentTime],
  description: "A custom agent for UI testing with multiple tools",
});

// Export agents for the UI to discover (this is optional - the UI will auto-discover)
global.uiAgent = uiAgent;
global.testAgent = testAgent;
global.mathAgent = mathAgent;
global.timeAgent = timeAgent;

console.log("🤖 Test agents loaded successfully!");
console.log(
  "Available agents:",
  [uiAgent.name, testAgent.name, mathAgent.name, timeAgent.name].join(", ")
);
