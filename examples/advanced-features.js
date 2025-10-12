require("dotenv").config();
const OpenAI = require("openai");
const {
  Agent,
  AgentController,
  Result,
  Session,
  ToolConfirmation,
} = require("agents-js");
const { serperSearch, calculate } = require("agents-js/tools");

const client = new OpenAI({
  apiKey: process.env.OPENAI_API_KEY,
  baseURL: process.env.OPENAI_BASE_URL,
});

// Custom tool that requires confirmation
function sendEmail({ to, subject, body }) {
  /**
   * @param {string} to - Email recipient
   * @param {string} subject - Email subject
   * @param {string} body - Email body
   * @description Send an email (requires confirmation)
   */
  return new Result({
    value: `Email sent to ${to} with subject "${subject}"`,
  });
}

// Custom tool for user preferences
function updateUserPreferences({ preferences }) {
  /**
   * @param {object} preferences - User preferences object
   * @description Update user preferences in the session
   */
  return new Result({
    value: `Updated user preferences: ${JSON.stringify(preferences)}`,
    contextVariables: { userPreferences: preferences },
  });
}

// Confirmation handler for dangerous operations
const confirmationHandler = async (toolName, args, message) => {
  console.log(`\n⚠️  Confirmation Required: ${message}`);
  console.log(`Tool: ${toolName}`);
  console.log(`Arguments:`, args);

  // In a real application, you would prompt the user
  // For this example, we'll auto-approve
  console.log("✅ Auto-approved for demo purposes");
  return true;
};

const controller = new AgentController(client, {
  confirmationHandler,
  apiKeys: {
    serper: process.env.SERPER_API_KEY,
    firecrawl: process.env.FIRECRAWL_API_KEY,
  },
});

const agent = new Agent({
  name: "AdvancedAssistant",
  model: "gpt-4o-mini",
  instructions: `You are an advanced assistant with multiple capabilities:
  - Use serperSearch for web searches
  - Use calculate for mathematical operations
  - Use updateUserPreferences to save user preferences
  - Use sendEmail for email operations (requires confirmation)
  
  Always be helpful and remember user preferences across conversations.`,
  functions: [
    serperSearch,
    calculate,
    updateUserPreferences,
    new ToolConfirmation({
      tool: sendEmail,
      message: "⚠️ Confirm sending email?",
    }),
  ],

  // Lifecycle callbacks
  beforeModel: async ({ messages, contextVariables }) => {
    console.log("🔄 About to call model with", messages.length, "messages");
  },

  afterModel: async ({ response }) => {
    if (
      response &&
      response.choices &&
      response.choices[0] &&
      response.choices[0].message &&
      response.choices[0].message.content
    ) {
      console.log(
        "✅ Model responded with",
        response.choices[0].message.content.length,
        "characters"
      );
    } else {
      console.log("✅ Model responded (content length not available)");
    }
  },

  beforeTool: async (toolName, args, context) => {
    console.log(`🛠️  Executing tool: ${toolName}`);
    return true;
  },

  afterTool: async (toolName, args, result, context) => {
    console.log(`✅ Tool ${toolName} completed successfully`);
  },
});

async function runExample() {
  console.log("🤖 Advanced Features Example\n");

  // Create a session for persistence
  const session = new Session();
  await session.set("user_name", "Demo User");
  await session.set("conversation_count", 0);

  const contextVariables = {
    session: session,
    user_name: await session.get("user_name"),
  };

  const messages = [
    {
      role: "user",
      content:
        "Remember that I prefer dark mode and I'm interested in AI topics",
    },
  ];

  try {
    console.log("=== Setting User Preferences ===");
    const response1 = await controller.run(agent, messages, contextVariables);
    console.log(
      "🤖 Assistant:",
      response1.messages[response1.messages.length - 1].content
    );
    console.log(`💰 Cost: $${response1.cost.toFixed(4)}\n`);

    // Follow-up with email request
    const followUpMessages = [
      ...messages,
      ...response1.messages,
      {
        role: "user",
        content:
          "Send me an email about the latest AI news to demo@example.com",
      },
    ];

    console.log("=== Email with Confirmation ===");
    const response2 = await controller.run(
      agent,
      followUpMessages,
      contextVariables
    );
    console.log(
      "🤖 Assistant:",
      response2.messages[response2.messages.length - 1].content
    );
    console.log(`💰 Cost: $${response2.cost.toFixed(4)}\n`);

    // Show session data
    console.log("=== Session Data ===");
    console.log("User name:", await session.get("user_name"));
    console.log("Conversation count:", await session.get("conversation_count"));

    // Show token usage
    console.log("\n=== Token Usage ===");
    const tokenUsage = controller.getTokenUsage();
    console.log("Total input tokens:", tokenUsage.totalInputTokens);
    console.log("Total output tokens:", tokenUsage.totalOutputTokens);
    console.log("Total cost: $", tokenUsage.totalCost.toFixed(4));
  } catch (error) {
    console.error("❌ Error:", error.message);
    console.log("\nMake sure you have:");
    console.log("- OPENAI_API_KEY set in .env");
    console.log("- SERPER_API_KEY set in .env (for web search)");
    console.log("- Valid OpenAI endpoint configured");
  }
}

// Export the agent for the UI
module.exports = { agent };

runExample();
