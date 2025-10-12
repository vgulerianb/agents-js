const express = require("express");
const path = require("path");
const fs = require("fs");

// Use local agents-js instead of npm package
const agentsJsPath = path.resolve(__dirname, "../../../packages/agents-js/src");
const {
  Agent,
  AgentController,
  Result,
  Session,
  ToolConfirmation,
} = require(path.join(agentsJsPath, "index.js"));
const {
  serperSearch,
  firecrawlScrape,
  firecrawlSearch,
  calculate,
  getCurrentTime,
} = require(path.join(agentsJsPath, "tools", "index.js"));

const app = express();
const PORT = process.env.PORT || 3000;

// Middleware
app.use(express.json());
app.use(express.static(path.join(__dirname, "public")));

// Global variables for the loaded agents
let loadedAgents = {};
let controller = null;
let session = null;
let chatHistory = [];
let detailedLogs = [];

// Load agents from the specified file
function loadAgents(filePath) {
  try {
    console.log(`📁 Loading agents from: ${filePath}`);

    // Clear require cache to allow hot reloading
    delete require.cache[require.resolve(path.resolve(filePath))];

    // Load the file and capture its exports
    const moduleExports = require(path.resolve(filePath));

    // Try to extract agents from multiple sources
    const globalScope = global;
    const possibleAgents = {};

    // Check module.exports for agents
    if (moduleExports && typeof moduleExports === "object") {
      Object.keys(moduleExports).forEach((key) => {
        const obj = moduleExports[key];
        if (
          obj &&
          typeof obj === "object" &&
          obj.name &&
          obj.model &&
          obj.instructions
        ) {
          possibleAgents[key] = obj;
        }
      });
    }

    // Also check if there are any objects that look like agents in global scope
    Object.keys(globalScope).forEach((key) => {
      const obj = globalScope[key];
      if (
        obj &&
        typeof obj === "object" &&
        obj.name &&
        obj.model &&
        obj.instructions &&
        !possibleAgents[key] // Don't override if already found
      ) {
        possibleAgents[key] = obj;
      }
    });

    // If no agents found, try to find controller and use it
    if (Object.keys(possibleAgents).length === 0 && globalScope.controller) {
      console.log(
        "🤖 No agents found, but found controller. Creating default agent."
      );
      // Create a default agent that uses the controller
      const defaultAgent = {
        name: "DefaultAgent",
        model: "gpt-4o-mini",
        instructions:
          "You are a helpful assistant. Use the available tools and agents as needed.",
        functions: [],
        controller: globalScope.controller,
      };
      possibleAgents.defaultAgent = defaultAgent;
    }

    loadedAgents = possibleAgents;
    console.log(
      `✅ Loaded ${Object.keys(loadedAgents).length} agents:`,
      Object.keys(loadedAgents)
    );

    return Object.keys(loadedAgents);
  } catch (error) {
    console.error("❌ Error loading agents:", error.message);
    console.error(error.stack);
    return [];
  }
}

// Initialize controller and session
function initializeController() {
  const OpenAI = require("openai");

  controller = new AgentController(
    new OpenAI({
      apiKey: process.env.OPENAI_API_KEY,
      baseURL: process.env.OPENAI_BASE_URL || undefined,
    }),
    {
      apiKeys: {
        serper: process.env.SERPER_API_KEY,
        firecrawl: process.env.FIRECRAWL_API_KEY,
      },
    }
  );

  session = new Session();
  chatHistory = [];
  detailedLogs = [];
}

// API Routes
app.get("/api/agents", (req, res) => {
  res.json({
    agents: Object.keys(loadedAgents),
    agentDetails: Object.entries(loadedAgents).map(([key, agent]) => ({
      key: key,
      name: agent.name,
      model: agent.model,
      description: agent.description,
      functions: agent.functions?.map((f) => f.name || "unnamed") || [],
      subAgents: agent.subAgents?.map((sa) => sa.name) || [],
    })),
  });
});

app.get("/api/logs", (req, res) => {
  res.json({ logs: detailedLogs });
});

app.get("/api/history", (req, res) => {
  res.json({ history: chatHistory });
});

app.post("/api/env", (req, res) => {
  const { key, value } = req.body;
  if (key && value !== undefined) {
    process.env[key] = value;
    initializeController(); // Re-initialize with new env vars
    console.log(`🔧 Environment variable updated: ${key}=${value}`);
    res.json({ success: true, message: `Updated ${key}` });
  } else {
    res.status(400).json({ error: "Key and value are required" });
  }
});

app.get("/api/env", (req, res) => {
  const envVars = {
    OPENAI_API_KEY: process.env.OPENAI_API_KEY
      ? "***" + process.env.OPENAI_API_KEY.slice(-4)
      : "",
    OPENAI_BASE_URL: process.env.OPENAI_BASE_URL || "",
    SERPER_API_KEY: process.env.SERPER_API_KEY
      ? "***" + process.env.SERPER_API_KEY.slice(-4)
      : "",
    FIRECRAWL_API_KEY: process.env.FIRECRAWL_API_KEY
      ? "***" + process.env.FIRECRAWL_API_KEY.slice(-4)
      : "",
  };
  res.json(envVars);
});

app.post("/api/chat", async (req, res) => {
  try {
    const { message, context, agentKey } = req.body;

    if (!controller) {
      initializeController();
    }

    // Find the selected agent or use the first available agent
    let selectedAgent = null;
    const agentKeys = Object.keys(loadedAgents);

    if (agentKey && loadedAgents[agentKey]) {
      selectedAgent = loadedAgents[agentKey];
    } else if (agentKeys.length > 0) {
      selectedAgent = loadedAgents[agentKeys[0]];
    } else {
      return res
        .status(400)
        .json({ error: "No agents found in the loaded file" });
    }

    // Add user message to history
    chatHistory.push({
      role: "user",
      content: message,
      timestamp: new Date().toISOString(),
    });

    // Create context variables
    const contextVariables = {
      session: session,
      ...context,
    };

    // Log the start of the interaction
    const logEntry = {
      timestamp: new Date().toISOString(),
      agent: selectedAgent.name,
      userMessage: message,
      tools: selectedAgent.functions?.map((f) => f.name || "unnamed") || [],
      subAgents: selectedAgent.subAgents?.map((sa) => sa.name) || [],
      steps: [],
    };

    detailedLogs.push(logEntry);

    // Run the agent
    const messages = chatHistory.filter(
      (msg) =>
        msg.role !== "assistant" ||
        !msg.agentName ||
        msg.agentName === selectedAgent.name
    );

    const response = await controller.run(
      selectedAgent,
      messages,
      contextVariables
    );

    // Add assistant response to history
    chatHistory.push({
      role: "assistant",
      content: response.messages[response.messages.length - 1].content,
      agentName: response.agent.name,
      timestamp: new Date().toISOString(),
      cost: response.cost,
      tokenUsage: response.tokenUsage,
    });

    // Update log entry with results
    logEntry.assistantResponse =
      response.messages[response.messages.length - 1].content;
    logEntry.finalAgent = response.agent.name;
    logEntry.cost = response.cost;
    logEntry.tokenUsage = response.tokenUsage;
    logEntry.duration = Date.now() - new Date(logEntry.timestamp).getTime();

    res.json({
      response: response.messages[response.messages.length - 1].content,
      agent: response.agent.name,
      agentKey: Object.keys(loadedAgents).find(
        (key) => loadedAgents[key].name === response.agent.name
      ),
      cost: response.cost,
      tokenUsage: response.tokenUsage,
      logId: detailedLogs.length - 1,
    });
  } catch (error) {
    console.error("❌ Chat error:", error);
    res.status(500).json({ error: error.message });
  }
});

app.post("/api/clear", (req, res) => {
  chatHistory = [];
  detailedLogs = [];
  if (session) {
    session = new Session();
  }
  res.json({ success: true });
});

// Serve the main UI
app.get("/", (req, res) => {
  res.sendFile(path.join(__dirname, "public", "index.html"));
});

// Start server
const filePath = process.argv[2];
if (!filePath) {
  console.error("❌ Error: No file path provided");
  console.error("Usage: node server-dev.js <path-to-agent-file>");
  process.exit(1);
}

// Load .env if available
require("dotenv").config({ path: path.resolve(__dirname, "../../../.env") });

// Load agents and start server
const agentNames = loadAgents(filePath);
initializeController();

app.listen(PORT, () => {
  console.log(`
🎮 agents-playground Server Started (Development Mode)!

📊 Loaded ${agentNames.length} agents: ${agentNames.join(", ")}

🌐 Open your browser to: http://localhost:${PORT}
📁 Agent file: ${filePath}

🔧 Features:
- Interactive chat with all loaded agents
- Detailed logs of agent usage and tool calls
- Environment variable management
- Token usage and cost tracking
- Session management
- Real-time agent switching

Press Ctrl+C to stop the server.
`);
});
