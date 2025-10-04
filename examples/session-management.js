require("dotenv").config();
const OpenAI = require("openai");
const { Agent, AgentController, Session } = require("../src/index");
const { getCurrentTime } = require("../src/tools");

const client = new OpenAI({
  apiKey: process.env.OPENAI_API_KEY,
  baseURL: process.env.OPENAI_BASE_URL,
});

const controller = new AgentController(client);

const agent = new Agent({
  name: "ConversationAgent",
  model: "gpt-4o-mini",
  instructions:
    "You are a helpful assistant. Remember information from previous messages in the conversation.",
  functions: [getCurrentTime],
});

async function main() {
  const session = new Session();

  console.log("Session ID:", session.id);
  console.log("\n=== Turn 1 ===");

  let messages = [
    { role: "user", content: "My name is Alice and I like pizza." },
  ];

  let response = await controller.run(agent, messages);
  console.log(
    "Assistant:",
    response.messages[response.messages.length - 1].content
  );

  await session.set("conversation_history", response.messages);

  console.log("\n=== Turn 2 ===");

  const previousHistory = await session.get("conversation_history");
  messages = [
    ...previousHistory,
    { role: "user", content: "What's my name and what food do I like?" },
  ];

  response = await controller.run(agent, messages);
  console.log(
    "Assistant:",
    response.messages[response.messages.length - 1].content
  );

  await session.set("conversation_history", response.messages);

  console.log("\n=== Turn 3 ===");

  const history = await session.get("conversation_history");
  messages = [...history, { role: "user", content: "What time is it?" }];

  response = await controller.run(agent, messages);
  console.log(
    "Assistant:",
    response.messages[response.messages.length - 1].content
  );

  console.log("\n=== Session Data ===");
  const conversationData = await session.get("conversation_history");
  console.log(`Total messages in session: ${conversationData.length}`);
}

main().catch(console.error);
