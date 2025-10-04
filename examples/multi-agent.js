require("dotenv").config();
const OpenAI = require("openai");
const { Agent, AgentController, Result } = require("../src/index");
const { serperSearch, calculate } = require("../src/tools");

const client = new OpenAI({
  apiKey: process.env.OPENAI_API_KEY,
  baseURL: process.env.OPENAI_BASE_URL,
});

const controller = new AgentController(client);

const searchAgent = new Agent({
  name: "SearchSpecialist",
  model: "gpt-4o-mini",
  instructions:
    "You are a search specialist. Use web search to find information. Be concise.",
  functions: [serperSearch],
  description: "Specialist in web searching and finding online information",
});

const mathAgent = new Agent({
  name: "MathSpecialist",
  model: "gpt-4o-mini",
  instructions: "You are a math specialist. Perform calculations accurately.",
  functions: [calculate],
  description: "Specialist in mathematical calculations",
});

function transferToSearch() {
  return new Result({
    value: "Transferring to search specialist...",
    agent: searchAgent,
  });
}

function transferToMath() {
  return new Result({
    value: "Transferring to math specialist...",
    agent: mathAgent,
  });
}

const coordinatorAgent = new Agent({
  name: "Coordinator",
  model: "gpt-4o-mini",
  instructions: `You are a coordinator agent. Route requests to the appropriate specialist:
  - For web searches, information lookup, or news: transfer to search specialist
  - For calculations or math problems: transfer to math specialist
  
  After transfer, let the specialist handle the request completely.`,
  functions: [transferToSearch, transferToMath],
  subAgents: [searchAgent, mathAgent],
});

async function main() {
  console.log("=== Task 1: Search Query ===");
  let messages = [
    { role: "user", content: "Find information about quantum computing" },
  ];

  let response = await controller.run(coordinatorAgent, messages);
  console.log("Active Agent:", response.agent.name);
  console.log(
    "Response:",
    response.messages[response.messages.length - 1].content
  );

  console.log("\n=== Task 2: Math Query ===");
  messages = [{ role: "user", content: "Calculate 156 * 789 + 2345" }];

  response = await controller.run(coordinatorAgent, messages);
  console.log("Active Agent:", response.agent.name);
  console.log(
    "Response:",
    response.messages[response.messages.length - 1].content
  );
}

main().catch(console.error);
