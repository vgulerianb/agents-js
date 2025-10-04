# agents-js Examples

This directory contains practical examples demonstrating the features of agents-js.

## Prerequisites

Before running the examples, make sure you have:

1. Installed dependencies: `npm install`
2. Create a `.env` file in the project root (copy from `.env.example`):
   ```bash
   cp .env.example .env
   ```
3. Configure your `.env` file with your settings:

   ```env
   # OpenAI Configuration (or compatible endpoint)
   OPENAI_API_KEY=your-api-key
   OPENAI_BASE_URL=http://localhost:3002/v1  # Optional: for local LLM endpoints

   # External Tool API Keys (optional)
   SERPER_API_KEY=your-serper-key
   FIRECRAWL_API_KEY=your-firecrawl-key
   ```

## Examples

### 1. Web Search Agent

Demonstrates using the Serper API for web search functionality.

```bash
node examples/web-search-agent.js
```

Features:

- Pre-built Serper search tool
- Token usage tracking
- Cost calculation

### 2. API Key Management

Shows how to configure API keys for external tools in the AgentController.

```bash
node examples/api-key-management.js
```

Features:

- Configure API keys in controller options
- Set/get API keys dynamically
- Three-tier priority system (direct → controller → environment)
- Automatic fallback to environment variables

### 3. Lifecycle Callbacks

Shows how to use lifecycle hooks to monitor and control agent behavior.

```bash
node examples/lifecycle-callbacks.js
```

Features:

- `beforeModel` callback - runs before LLM call
- `afterModel` callback - runs after LLM response
- `beforeTool` callback - runs before tool execution
- `afterTool` callback - runs after tool completion

### 4. Tool Confirmation (HITL)

Implements human-in-the-loop confirmation for dangerous operations.

```bash
node examples/tool-confirmation.js
```

Features:

- Interactive tool confirmation
- Safety for destructive operations
- Custom confirmation messages

### 5. Session Management

Demonstrates persistent session state across multiple turns.

```bash
node examples/session-management.js
```

Features:

- Session creation and management
- Conversation history persistence
- Multi-turn conversations

### 6. Multi-Agent System

Shows agent coordination and handoffs between specialized agents.

```bash
node examples/multi-agent.js
```

Features:

- Multiple specialized agents
- Agent routing and handoffs
- Coordinator pattern

### 7. Multi-Agent Context Demo

Demonstrates multi-agent conversations with persistent context and session management.

```bash
node examples/multi-agent-context.js
```

Features:

- Weather conversations across multiple cities
- Timezone comparisons and calculations
- Mixed tool usage (weather, time, calculations)
- Session persistence across interactions
- Context-aware agent handoffs

### 8. Weather Assistant

Demonstrates weather research, time calculations, and temperature conversions.

```bash
node examples/weather-assistant.js
```

Features:

- Current weather information
- Timezone conversions
- Temperature calculations
- Weather planning and comparisons

### 9. Research Assistant

Shows comprehensive research capabilities combining multiple tools.

```bash
node examples/research-assistant.js
```

Features:

- Technology research and analysis
- Financial calculations
- Event planning and budgeting
- Current events analysis
- Multi-tool research projects

### 10. Productivity Assistant

Demonstrates business and productivity use cases.

```bash
node examples/productivity-assistant.js
```

Features:

- International meeting scheduling
- Project budget calculations
- Market research
- Time tracking analysis
- Investment analysis

### 11. Educational Assistant

Shows educational and learning applications.

```bash
node examples/educational-assistant.js
```

Features:

- Math problem solving
- Historical research
- Scientific explanations
- Study planning
- Language learning

### 12. Combined Tools

Demonstrates complex scenarios using multiple tools together.

```bash
node examples/combined-tools.js
```

Features:

- Travel planning with time calculations
- Financial planning with research
- Event coordination across timezones
- Data analysis and calculations
- Research combined with calculations

## Pre-built Tools

The library includes several pre-built tools:

### Web Tools

- `serperSearch` - Web search via Serper.dev
- `firecrawlScrape` - Web scraping via Firecrawl.dev
- `firecrawlCrawl` - Website crawling

### Math Tools

- `calculate` - Safe expression evaluation
- `add`, `subtract`, `multiply`, `divide` - Basic operations

### DateTime Tools

- `getCurrentTime` - Get current time with timezone
- `getTimestamp` - Unix timestamp
- `formatDate` - Format timestamps

## Creating Custom Tools

Custom tools are just functions with JSDoc annotations:

```javascript
const { Result } = require("agents-js");

function myCustomTool({ param1, param2 }) {
  /**
   * @param {string} param1 - Description of param1
   * @param {number} param2 - Description of param2
   * @description What this tool does
   */

  // Your logic here
  const result = param1 + param2;

  return new Result({ value: `Result: ${result}` });
}
```

## Advanced Features

### Token Tracking

```javascript
const response = await controller.run(agent, messages);
console.log(`Total cost: $${response.cost.toFixed(4)}`);
console.log(`Tokens used: ${response.tokenUsage.totalTokens}`);
```

### Context Variables

```javascript
const contextVars = { userId: "123", userName: "Alice" };
const response = await controller.run(agent, messages, contextVars);
```

### Streaming Responses

```javascript
const stream = await controller.run(agent, messages, {}, null, true);
for await (const chunk of stream) {
  if (chunk.delim === "start") {
    console.log("Stream started");
  } else if (chunk.delim === "end") {
    console.log("Stream ended");
  } else if (chunk.content) {
    process.stdout.write(chunk.content);
  }
}
```

## Troubleshooting

### API Key Not Set

Make sure environment variables are set:

```bash
export OPENAI_API_KEY=sk-...
export SERPER_API_KEY=...
export FIRECRAWL_API_KEY=...
```

### Tool Not Found Error

Ensure tools are imported and added to the agent's functions array.

### Token Limit Exceeded

Use `maxTurns` parameter to limit conversation length:

```javascript
await controller.run(agent, messages, {}, null, false, false, 5);
```

## Learn More

- [Main README](../README.md)
- [API Documentation](../README.md#usage)
- [GitHub Issues](https://github.com/vgulerianb/agents-js/issues)
