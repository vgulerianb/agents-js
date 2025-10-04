# agents-js

A powerful and flexible JavaScript library for building intelligent AI agents with OpenAI's GPT models. Features include multi-agent orchestration, pre-built tools, lifecycle callbacks, session management, token tracking, and human-in-the-loop confirmations.

## ✨ Features

- 🤖 **Multi-Agent Orchestration** - Coordinate multiple specialized agents
- 🛠️ **Pre-built Tools** - Web search, scraping, calculator, datetime, and more
- 🔄 **Lifecycle Callbacks** - Hook into agent execution flow
- 💾 **Session Management** - Persist conversation state
- 💰 **Token Tracking** - Monitor usage and costs
- ✋ **Human-in-the-Loop** - Confirm dangerous operations
- 📝 **TypeScript Support** - Full type definitions included
- 🌊 **Streaming** - Real-time response streaming

## Installation

```bash
npm install agents-js
```

## Quick Start

```javascript
require("dotenv").config();
const OpenAI = require("openai");
const { Agent, AgentController } = require("agents-js");
const { serperSearch } = require("agents-js/tools");

const client = new OpenAI({
  apiKey: process.env.OPENAI_API_KEY,
  baseURL: process.env.OPENAI_BASE_URL, // Optional: for local LLM endpoints
});

const controller = new AgentController(client, {
  apiKeys: {
    serper: process.env.SERPER_API_KEY,
    firecrawl: process.env.FIRECRAWL_API_KEY,
  },
});

const agent = new Agent({
  name: "SearchAssistant",
  model: "gpt-4o-mini",
  instructions: "You are a helpful assistant with web search capabilities.",
  functions: [serperSearch],
});

const messages = [{ role: "user", content: "What's new in AI?" }];
const response = await controller.run(agent, messages);

console.log(response.messages[response.messages.length - 1].content);
console.log(`Cost: $${response.cost.toFixed(4)}`);
```

## Pre-built Tools

### Web Tools

```javascript
const {
  serperSearch,
  firecrawlScrape,
  firecrawlCrawl,
} = require("agents-js/tools");

// serperSearch automatically falls back to Firecrawl if Serper key is missing
serperSearch({ query: "AI agents 2025" });
firecrawlSearch({ query: "latest news" });
firecrawlScrape({ url: "https://example.com" });
```

### Math Tools

```javascript
const {
  calculate,
  add,
  subtract,
  multiply,
  divide,
} = require("agents-js/tools");

calculate({ expression: "25 * 48 + 100" });
add({ a: 5, b: 10 });
```

### DateTime Tools

```javascript
const { getCurrentTime, getTimestamp, formatDate } = require("agents-js/tools");

getCurrentTime({ timezone: "America/New_York" });
getTimestamp();
formatDate({ timestamp: 1234567890000, format: "iso" });
```

### Web Tools

- `serperSearch` - Web search via Serper.dev (with Firecrawl fallback)
- `firecrawlSearch` - Web search via Firecrawl.dev search API
- `firecrawlScrape` - Web scraping via Firecrawl.dev
- `firecrawlCrawl` - Website crawling

## Advanced Features

### API Key Management

Configure API keys for external tools in one place:

```javascript
const controller = new AgentController(client, {
  apiKeys: {
    serper: "your-serper-key",
    firecrawl: "your-firecrawl-key",
  },
});

controller.setApiKey("serper", "new-key");
const key = controller.getApiKey("serper");
```

**API Key Management**:

1. AgentController configured keys: `controller.setApiKey("serper", "key")`
2. Environment variables: `SERPER_API_KEY`, `FIRECRAWL_API_KEY`

**Automatic Fallback**: `serperSearch` automatically falls back to Firecrawl if the Serper API key is missing or if the Serper API call fails. This ensures reliable web search functionality even if one service is unavailable.

**Tool Usage**: Tools automatically use configured API keys - no need to pass `apiKey` parameters.

### Lifecycle Callbacks

Hook into the agent execution flow:

```javascript
const agent = new Agent({
  name: "Assistant",
  instructions: "You are helpful.",
  functions: [myTool],

  beforeModel: async ({ messages, contextVariables }) => {
    console.log("About to call model");
  },

  afterModel: async ({ response }) => {
    console.log("Model responded");
  },

  beforeTool: async (toolName, args, context) => {
    console.log(`Executing ${toolName}`);
    return true;
  },

  afterTool: async (toolName, args, result, context) => {
    console.log(`${toolName} completed`);
  },
});
```

### Session Management

Persist conversation state across turns:

```javascript
const { Session } = require("agents-js");

const session = new Session();

await session.set("user_name", "Alice");
await session.set("conversation_history", messages);

const name = await session.get("user_name");
const history = await session.get("conversation_history");
```

### Tool Confirmation (Human-in-the-Loop)

Require user confirmation for dangerous operations:

```javascript
const { ToolConfirmation } = require("agents-js");

function deleteFile({ filename }) {
  return new Result({ value: `Deleted ${filename}` });
}

const confirmationHandler = async (toolName, args, message) => {
  console.log(message);
  return true;
};

const controller = new AgentController(client, { confirmationHandler });

const agent = new Agent({
  functions: [
    new ToolConfirmation({
      tool: deleteFile,
      message: "⚠️ Confirm file deletion?",
    }),
  ],
});
```

### Token Usage Tracking

Monitor costs and token usage:

```javascript
const response = await controller.run(agent, messages);

console.log(`Input tokens: ${response.tokenUsage.totalInputTokens}`);
console.log(`Output tokens: ${response.tokenUsage.totalOutputTokens}`);
console.log(`Total cost: $${response.cost.toFixed(4)}`);

controller.resetTokenUsage();
```

### Multi-Agent Systems

Create specialized agents that work together:

```javascript
const searchAgent = new Agent({
  name: "SearchSpecialist",
  instructions: "You specialize in web search.",
  functions: [serperSearch],
  description: "Expert at finding online information",
});

const mathAgent = new Agent({
  name: "MathSpecialist",
  instructions: "You specialize in calculations.",
  functions: [calculate],
  description: "Expert at mathematical operations",
});

const coordinator = new Agent({
  name: "Coordinator",
  instructions: `You intelligently route requests to specialized agents based on their expertise.

  AVAILABLE AGENTS:
  - SearchSpecialist: Expert at finding online information. Use for web searches and research.
  - MathSpecialist: Expert at mathematical operations. Use for calculations and math problems.

  When you need a specialist, respond with: "TRANSFER_TO: [AgentName]"
  The system will automatically route to that agent.`,
  subAgents: [searchAgent, mathAgent],
});

const response = await controller.run(coordinator, messages);
console.log("Active agent:", response.agent.name);
```

### Streaming Responses

Stream responses in real-time:

```javascript
const stream = await controller.run(agent, messages, {}, null, true);

for await (const chunk of stream) {
  if (chunk.delim === "start") {
    console.log("Starting stream...");
  } else if (chunk.delim === "end") {
    console.log("\nStream ended.");
  } else if (chunk.content) {
    process.stdout.write(chunk.content);
  } else if (chunk.response) {
    console.log("\nFinal response:", chunk.response);
  }
}
```

### Context Variables

Pass dynamic context to your agents:

```javascript
const contextVariables = {
  userId: "123",
  userName: "Alice",
  preferences: { theme: "dark" },
};

const response = await controller.run(agent, messages, contextVariables);
```

Functions can access context variables:

```javascript
function personalizedGreeting({ context_variables }) {
  /**
   * @description Greet user with their name
   */
  const name = context_variables.userName || "there";
  return new Result({ value: `Hello, ${name}!` });
}
```

## Custom Tools

Create custom tools with JSDoc annotations:

```javascript
const { Result } = require("agents-js");

function fetchWeather({ city }) {
  /**
   * @param {string} city - City name to get weather for
   * @description Get current weather for a city
   */

  const temp = Math.floor(Math.random() * 30) + 10;
  return new Result({
    value: `The temperature in ${city} is ${temp}°C`,
  });
}

const agent = new Agent({
  functions: [fetchWeather],
});
```

## API Reference

### Agent

```javascript
new Agent({
  name: string,
  model: string,
  instructions: string | function,
  functions: Array<Function | ToolConfirmation>,
  toolChoice: string | null,
  parallelToolCalls: boolean,
  beforeModel: function,
  afterModel: function,
  beforeTool: function,
  afterTool: function,
  subAgents: Array<Agent>,
  description: string,
})
```

### AgentController

```javascript
new AgentController(client, {
  confirmationHandler: async (toolName, args, message) => boolean,
  apiKeys: {
    serper: "key",
    firecrawl: "key",
  },
});

controller.run(
  agent,
  messages,
  contextVariables,
  modelOverride,
  stream,
  debug,
  maxTurns,
  executeTools
);
controller.setApiKey(service, key);
controller.getApiKey(service);
controller.getTokenUsage();
controller.resetTokenUsage();
```

### Result

```javascript
new Result({
  value: string,
  agent: Agent | null,
  contextVariables: object,
});
```

### Response

```javascript
{
  messages: Array<Message>,
  agent: Agent,
  contextVariables: object,
  tokenUsage: object,
  cost: number,
}
```

## Examples

See the [examples directory](./examples) for complete working examples:

**Core Features:**

- [Web Search Agent](./examples/web-search-agent.js) - Basic web search with fallback
- [API Key Management](./examples/api-key-management.js) - Centralized API key configuration
- [Lifecycle Callbacks](./examples/lifecycle-callbacks.js) - Agent execution hooks
- [Tool Confirmation](./examples/tool-confirmation.js) - Human-in-the-loop operations
- [Session Management](./examples/session-management.js) - Persistent conversation state
- [Multi-Agent System](./examples/multi-agent.js) - Agent coordination
- [Multi-Agent Context](./examples/multi-agent-context.js) - Context-aware multi-agent conversations

**Practical Applications:**

- [Weather Assistant](./examples/weather-assistant.js) - Weather research and calculations
- [Research Assistant](./examples/research-assistant.js) - Comprehensive research tasks
- [Productivity Assistant](./examples/productivity-assistant.js) - Business and productivity tools
- [Educational Assistant](./examples/educational-assistant.js) - Learning and education
- [Combined Tools](./examples/combined-tools.js) - Complex multi-tool scenarios

## Environment Variables

Create a `.env` file in your project root:

```env
# OpenAI Configuration (or compatible endpoint)
OPENAI_API_KEY=your-api-key
OPENAI_BASE_URL=http://localhost:3002/v1  # Optional: for local LLM endpoints

# External Tool API Keys (optional)
SERPER_API_KEY=your-serper-key
FIRECRAWL_API_KEY=your-firecrawl-key
```

**Using Local LLM Endpoints:**

agents-js works with any OpenAI-compatible API endpoint. For example, to use a local LLM:

```bash
# Example: Local LLM at localhost:3002
OPENAI_API_KEY=your-local-key
OPENAI_BASE_URL=http://localhost:3002/v1

# Example: Ollama
OPENAI_API_KEY=ollama
OPENAI_BASE_URL=http://localhost:11434/v1

# Example: LM Studio
OPENAI_API_KEY=lm-studio
OPENAI_BASE_URL=http://localhost:1234/v1
```

## TypeScript

Full TypeScript definitions are included:

```typescript
import { Agent, AgentController, Result, Response, Session } from "agents-js";
import { serperSearch, calculate } from "agents-js/tools";

const agent: Agent = new Agent({
  name: "Assistant",
  model: "gpt-4o-mini",
  instructions: "You are helpful.",
});
```

## Contributing

Contributions are welcome! Please feel free to submit issues and pull requests.

## License

MIT License - see [LICENSE](./LICENSE) file for details.

## Author

Vikrant Guleria

## Links

- [GitHub Repository](https://github.com/vgulerianb/agents-js)
- [npm Package](https://www.npmjs.com/package/agents-js)
- [Examples](./examples)

---

Built with ❤️ for the AI agent community
