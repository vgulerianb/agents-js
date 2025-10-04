require("dotenv").config();
const OpenAI = require("openai");
const { Agent, AgentController, Session, Result } = require("../src/index");
const { serperSearch, getCurrentTime, calculate } = require("../src/tools");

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

const weatherAgent = new Agent({
  name: "WeatherSpecialist",
  model: "gpt-4o-mini",
  instructions: `You are a weather specialist. When asked about weather, you MUST use the serperSearch tool.

INSTRUCTIONS:
1. For any weather question, immediately call serperSearch with the query "current weather in [location]"
2. Wait for the tool response before providing your answer
3. Use the tool results to provide accurate weather information
4. If the tool fails, provide a helpful response explaining you couldn't get current data

Do not provide weather information without using the serperSearch tool first.`,
  functions: [serperSearch],
  description: "Expert in current weather conditions worldwide",
});

const timeAgent = new Agent({
  name: "TimeSpecialist",
  model: "gpt-4o-mini",
  instructions: `You are a time specialist. When asked about time, you MUST use the getCurrentTime tool.

INSTRUCTIONS:
1. For any time question, immediately call getCurrentTime with the appropriate timezone
2. Wait for the tool response before providing your answer
3. Use the tool results to provide accurate time information
4. Always specify the timezone clearly in your response

Do not provide time information without using the getCurrentTime tool first.`,
  functions: [getCurrentTime],
  description: "Expert in global time information",
});

const calculationAgent = new Agent({
  name: "CalculationSpecialist",
  model: "gpt-4o-mini",
  instructions: `You are a calculation specialist. When asked about calculations or math, you MUST use the calculate tool.

INSTRUCTIONS:
1. For any mathematical question, immediately call the calculate tool with the expression
2. Wait for the tool response before providing your answer
3. Use the tool results to provide accurate calculations
4. Explain your calculations clearly and provide context

Do not perform calculations manually - always use the calculate tool.`,
  functions: [calculate],
  description: "Expert in mathematical calculations",
});

function transferToAgent({ agentName }) {
  /**
   * @param {string} agentName - Name of the agent to transfer to
   * @description Transfer to a specific agent by name
   */
  const availableAgents = [weatherAgent, timeAgent, calculationAgent];
  const targetAgent = availableAgents.find((a) => a.name === agentName);

  if (targetAgent) {
    return new Result({
      value: `Transferring to ${agentName} for specialized assistance.`,
      agentName: agentName,
    });
  }

  return new Result({
    value: `Error: Agent "${agentName}" not found. Available agents: ${availableAgents
      .map((a) => a.name)
      .join(", ")}`,
  });
}

const conversationAgent = new Agent({
  name: "ConversationManager",
  model: "gpt-4o-mini",
  instructions: `You are a conversation manager that routes requests to specialized agents.

  ROUTING RULES:
  - If user mentions "weather", "temperature", "conditions", or "forecast" → TRANSFER to "WeatherSpecialist"
  - If user mentions "time", "clock", "hour", or timezones → TRANSFER to "TimeSpecialist"
  - If user mentions "calculate", "math", "add", "subtract", "multiply", or "divide" → TRANSFER to "CalculationSpecialist"
  - For all other questions → respond directly

  You MUST use the transferToAgent function when any of these keywords are detected.
  Always explain why you're transferring to a specific agent.

  Maintain conversation context and remember previous interactions.`,
  functions: [transferToAgent],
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

  const assistantResponse =
    response1.messages[response1.messages.length - 1].content;
  console.log(
    "🤖 Assistant:",
    assistantResponse.length > 200
      ? assistantResponse.substring(0, 200) + "..."
      : assistantResponse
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

  // Store conversation history in session
  await session.set("conversation_history", response2.messages);

  const assistantResponse2 =
    response2.messages[response2.messages.length - 1].content;
  console.log(
    "🤖 Assistant:",
    assistantResponse2.length > 200
      ? assistantResponse2.substring(0, 200) + "..."
      : assistantResponse2
  );

  console.log(
    `\n💰 Total Tokens: ${(response1.totalTokens || 0) + (response2.totalTokens || 0)}`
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

  const assistantResponse =
    response1.messages[response1.messages.length - 1].content;
  console.log(
    "🤖 Assistant:",
    assistantResponse.length > 200
      ? assistantResponse.substring(0, 200) + "..."
      : assistantResponse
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

  const assistantResponse2 =
    response2.messages[response2.messages.length - 1].content;
  console.log(
    "🤖 Assistant:",
    assistantResponse2.length > 200
      ? assistantResponse2.substring(0, 200) + "..."
      : assistantResponse2
  );

  // Store conversation history in session
  await session.set("timezone_conversation", response2.messages);

  console.log(
    `\n💰 Total Tokens: ${(response1.totalTokens || 0) + (response2.totalTokens || 0)}`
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

  const assistantResponse =
    response1.messages[response1.messages.length - 1].content;
  console.log(
    "🤖 Assistant:",
    assistantResponse.length > 200
      ? assistantResponse.substring(0, 200) + "..."
      : assistantResponse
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

  const assistantResponse2 =
    response2.messages[response2.messages.length - 1].content;
  console.log(
    "🤖 Assistant:",
    assistantResponse2.length > 200
      ? assistantResponse2.substring(0, 200) + "..."
      : assistantResponse2
  );

  // Store conversation history in session
  await session.set("mixed_conversation", response2.messages);

  console.log(
    `\n💰 Total Tokens: ${(response1.totalTokens || 0) + (response2.totalTokens || 0)}`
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

  const assistantResponse =
    response1.messages[response1.messages.length - 1].content;
  console.log(
    "🤖 Assistant:",
    assistantResponse.length > 200
      ? assistantResponse.substring(0, 200) + "..."
      : assistantResponse
  );

  // Store in session for persistence
  await session.set("user_info", {
    favoriteFood: "pizza",
    location: "California",
  });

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

  const assistantResponse2 =
    response2.messages[response2.messages.length - 1].content;
  console.log(
    "🤖 Assistant:",
    assistantResponse2.length > 200
      ? assistantResponse2.substring(0, 200) + "..."
      : assistantResponse2
  );

  // Show session data
  console.log("\n📊 Session Data:");
  const userInfo = await session.get("user_info");
  const conversationHistory = await session.get("conversation_history");
  const timezoneConversation = await session.get("timezone_conversation");
  const mixedConversation = await session.get("mixed_conversation");
  
  const totalMessages = (conversationHistory?.length || 0) + 
                       (timezoneConversation?.length || 0) + 
                       (mixedConversation?.length || 0);
  
  console.log(`User info:`, userInfo);
  console.log(`Total messages in session: ${totalMessages}`);

  console.log(
    `\n💰 Total Tokens: ${(response1.totalTokens || 0) + (response2.totalTokens || 0)}`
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
