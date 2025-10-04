require("dotenv").config();
const OpenAI = require("openai");
const { Agent, AgentController, Session, Result } = require("../src/index");
const { serperSearch, getCurrentTime, calculate } = require("../src/tools");

const client = new OpenAI({
  apiKey: process.env.OPENAI_API_KEY,
  baseURL: process.env.OPENAI_BASE_URL,
});

const controller = new AgentController(client);

const weatherAgent = new Agent({
  name: "WeatherSpecialist",
  model: "gpt-4o-mini",
  instructions: `You are a weather specialist. Use the serperSearch tool to find current weather conditions for any location. Always provide accurate, up-to-date weather information including temperature, conditions, and any notable weather events.`,
  functions: [serperSearch],
  description: "Expert in current weather conditions worldwide",
});

const timeAgent = new Agent({
  name: "TimeSpecialist",
  model: "gpt-4o-mini",
  instructions: `You are a time specialist. Use the getCurrentTime tool to provide accurate time information for any timezone or location. Always specify the timezone clearly and provide context about time differences.`,
  functions: [getCurrentTime],
  description: "Expert in global time information",
});

const calculationAgent = new Agent({
  name: "CalculationSpecialist",
  model: "gpt-4o-mini",
  instructions: `You are a calculation specialist. Use the calculate tool for any mathematical operations. Explain your calculations clearly and provide context for the results.`,
  functions: [calculate],
  description: "Expert in mathematical calculations",
});

function transferToWeather() {
  return new Result({
    value: "Transferring to weather specialist for current conditions.",
    agent: weatherAgent,
  });
}

function transferToTime() {
  return new Result({
    value: "Transferring to time specialist for accurate time information.",
    agent: timeAgent,
  });
}

function transferToCalculation() {
  return new Result({
    value:
      "Transferring to calculation specialist for mathematical operations.",
    agent: calculationAgent,
  });
}

const conversationAgent = new Agent({
  name: "ConversationManager",
  model: "gpt-4o-mini",
  instructions: `You are a conversation manager that routes requests to specialized agents based on the user's needs:

  - For weather questions: transfer to weather specialist
  - For time questions: transfer to time specialist
  - For calculation questions: transfer to calculation specialist

  Always maintain conversation context and remember previous interactions.
  When transferring, provide a brief explanation of why you're transferring.`,
  functions: [transferToWeather, transferToTime, transferToCalculation],
  subAgents: [weatherAgent, timeAgent, calculationAgent],
});

async function example1_WeatherConversation() {
  console.log("=== Example 1: Weather Conversation with Context ===\n");

  const session = new Session();

  const messages1 = [
    {
      role: "user",
      content: "What's the current weather in Sarkaghat, India?",
    },
  ];

  console.log("🤖 User: What's the current weather in Sarkaghat, India?");
  const response1 = await controller.run(conversationAgent, messages1, {
    session: session,
    userId: "user123",
  });

  console.log(
    "🤖 Assistant:",
    response1.messages[response1.messages.length - 1].content
  );

  // Maintain context for next question
  const messages2 = [
    ...response1.messages,
    { role: "user", content: "What about New York City?" },
  ];

  console.log("\n🤖 User: What about New York City?");
  const response2 = await controller.run(conversationAgent, messages2, {
    session: session,
    userId: "user123",
  });

  console.log(
    "🤖 Assistant:",
    response2.messages[response2.messages.length - 1].content
  );

  console.log(
    `\n💰 Total Cost: $${(response1.cost + response2.cost).toFixed(4)}`
  );
}

async function example2_TimezoneConversation() {
  console.log("\n=== Example 2: Timezone Conversation with Context ===\n");

  const session = new Session();

  const messages1 = [
    { role: "user", content: "What time is it in Tokyo right now?" },
  ];

  console.log("🤖 User: What time is it in Tokyo right now?");
  const response1 = await controller.run(conversationAgent, messages1, {
    session: session,
    userId: "user456",
  });

  console.log(
    "🤖 Assistant:",
    response1.messages[response1.messages.length - 1].content
  );

  // Continue conversation with context
  const messages2 = [
    ...response1.messages,
    {
      role: "user",
      content: "What's the time difference between Tokyo and London?",
    },
  ];

  console.log(
    "\n🤖 User: What's the time difference between Tokyo and London?"
  );
  const response2 = await controller.run(conversationAgent, messages2, {
    session: session,
    userId: "user456",
  });

  console.log(
    "🤖 Assistant:",
    response2.messages[response2.messages.length - 1].content
  );

  console.log(
    `\n💰 Total Cost: $${(response1.cost + response2.cost).toFixed(4)}`
  );
}

async function example3_MixedConversation() {
  console.log("\n=== Example 3: Mixed Conversation with Multiple Tools ===\n");

  const session = new Session();

  const messages1 = [
    {
      role: "user",
      content:
        "I need to calculate how much 25°C is in Fahrenheit for my trip planning.",
    },
  ];

  console.log(
    "🤖 User: I need to calculate how much 25°C is in Fahrenheit for my trip planning."
  );
  const response1 = await controller.run(conversationAgent, messages1, {
    session: session,
    userId: "user789",
  });

  console.log(
    "🤖 Assistant:",
    response1.messages[response1.messages.length - 1].content
  );

  // Continue with weather question
  const messages2 = [
    ...response1.messages,
    {
      role: "user",
      content:
        "Now I need to know the current weather in that location for my trip.",
    },
  ];

  console.log(
    "\n🤖 User: Now I need to know the current weather in that location for my trip."
  );
  const response2 = await controller.run(conversationAgent, messages2, {
    session: session,
    userId: "user789",
  });

  console.log(
    "🤖 Assistant:",
    response2.messages[response2.messages.length - 1].content
  );

  console.log(
    `\n💰 Total Cost: $${(response1.cost + response2.cost).toFixed(4)}`
  );
}

async function example4_SessionPersistence() {
  console.log(
    "\n=== Example 4: Session Persistence Across Multiple Interactions ===\n"
  );

  const session = new Session();

  // First interaction
  const messages1 = [
    {
      role: "user",
      content: "Remember that I like pizza and I'm from California.",
    },
  ];

  console.log("🤖 User: Remember that I like pizza and I'm from California.");
  const response1 = await controller.run(conversationAgent, messages1, {
    session: session,
    userId: "user101",
  });

  console.log(
    "🤖 Assistant:",
    response1.messages[response1.messages.length - 1].content
  );

  // Second interaction (should remember context)
  const messages2 = [
    ...response1.messages,
    { role: "user", content: "What's my favorite food and where am I from?" },
  ];

  console.log("\n🤖 User: What's my favorite food and where am I from?");
  const response2 = await controller.run(conversationAgent, messages2, {
    session: session,
    userId: "user101",
  });

  console.log(
    "🤖 Assistant:",
    response2.messages[response2.messages.length - 1].content
  );

  // Show session data
  console.log("\n📊 Session Data:");
  const conversationData = await session.get("conversation_history");
  console.log(`Total messages in session: ${conversationData.length}`);

  console.log(
    `\n💰 Total Cost: $${(response1.cost + response2.cost).toFixed(4)}`
  );
}

async function main() {
  console.log("🤖 Multi-Agent Context Demo");
  console.log("=" * 50);

  try {
    await example1_WeatherConversation();
    await example2_TimezoneConversation();
    await example3_MixedConversation();
    await example4_SessionPersistence();

    console.log("\n" + "=" * 50);
    console.log("✅ All multi-agent context examples completed successfully!");
  } catch (error) {
    console.error("❌ Error running examples:", error.message);
    console.log("\nMake sure you have:");
    console.log("- OPENAI_API_KEY set in .env");
    console.log("- SERPER_API_KEY set in .env (for weather examples)");
    console.log("- Valid OpenAI endpoint configured");
  }
}

main();
