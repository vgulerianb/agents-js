require("dotenv").config();
const OpenAI = require("openai");
const { Agent, AgentController } = require("../src/index");
const { getCurrentTime, calculate } = require("../src/tools");

const client = new OpenAI({
  apiKey: process.env.OPENAI_API_KEY,
  baseURL: process.env.OPENAI_BASE_URL,
});

const controller = new AgentController(client);

const agent = new Agent({
  name: "CallbackAgent",
  model: "gpt-4o-mini",
  instructions:
    "You are a helpful assistant with access to time and calculator tools.",
  functions: [getCurrentTime, calculate],

  beforeModel: async ({ messages }) => {
    console.log(
      "\n[beforeModel] About to call model with",
      messages.length,
      "messages"
    );
  },

  afterModel: async ({ response }) => {
    console.log("[afterModel] Model responded");
  },

  beforeTool: async (toolName, args) => {
    console.log(`[beforeTool] Executing ${toolName} with args:`, args);
  },

  afterTool: async (toolName, args, result) => {
    console.log(
      `[afterTool] ${toolName} completed with result:`,
      result.value.substring(0, 50)
    );
  },
});

async function main() {
  const messages = [
    { role: "user", content: "What time is it and what is 25 * 48?" },
  ];

  console.log("Running agent with lifecycle callbacks...\n");

  const response = await controller.run(agent, messages);

  console.log("\n=== Final Response ===");
  console.log(response.messages[response.messages.length - 1].content);
}

main().catch(console.error);
