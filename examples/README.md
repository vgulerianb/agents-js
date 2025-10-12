# Examples

This directory contains practical examples demonstrating the key features of `agents-js`.

**All examples are compatible with the web UI!** Simply run:

```bash
npx agents-playground ./examples/[example-name].js
```

For example:

```bash
npx agents-playground ./examples/basic-agent.js
npx agents-playground ./examples/multi-agent-system.js
npx agents-playground ./examples/subagents-parallel.js
```

## Prerequisites

Before running the examples, make sure you have:

1. **Environment Variables**: Create a `.env` file in the project root:

   ```env
   # OpenAI Configuration (or compatible endpoint)
   OPENAI_API_KEY=your-api-key
   OPENAI_BASE_URL=http://localhost:3002/v1  # Optional: for local LLM endpoints

   # External Tool API Keys (optional)
   SERPER_API_KEY=your-serper-key
   FIRECRAWL_API_KEY=your-firecrawl-key
   ```

2. **Dependencies**: Install required packages:
   ```bash
   npm install
   ```

## Examples

### 1. Basic Agent (`basic-agent.js`)

Demonstrates the core functionality with a single agent that has multiple tools:

- **Custom Tool**: `getRandomJoke` - Shows how to create custom tools
- **Pre-built Tools**: `serperSearch`, `calculate`, `getCurrentTime`
- **Tool Usage**: Web search and custom joke generation

```bash
node examples/basic-agent.js
```

**Features Shown:**

- Custom tool creation with JSDoc annotations
- Multiple tool integration
- Conversation flow with follow-up questions
- Cost tracking

### 2. Multi-Agent System (`multi-agent-system.js`)

Demonstrates automatic agent orchestration with specialized agents:

- **Weather Specialist**: Uses web search and custom weather analysis
- **Math Specialist**: Handles mathematical calculations
- **Time Specialist**: Manages time-related queries
- **Coordinator**: Automatically routes requests to appropriate specialists

```bash
node examples/multi-agent-system.js
```

**Features Shown:**

- Automatic `transferToAgent` functionality
- Specialized agent creation
- Custom tool integration (`analyzeWeatherData`)
- Seamless agent handoffs

### 3. Advanced Features (`advanced-features.js`)

Demonstrates advanced library features:

- **Session Management**: Persistent user data across conversations
- **Tool Confirmation**: Human-in-the-loop for sensitive operations
- **Lifecycle Callbacks**: Hooks into agent execution flow
- **Token Tracking**: Monitor usage and costs
- **Context Variables**: Pass dynamic data to agents

```bash
node examples/advanced-features.js
```

**Features Shown:**

- `Session` class for data persistence
- `ToolConfirmation` for email operations
- Lifecycle callbacks (`beforeModel`, `afterModel`, `beforeTool`, `afterTool`)
- Token usage tracking and cost calculation
- Context variable management

### 4. Subagents with Parallel Tool Calls (`subagents-parallel.js`)

Demonstrates complex multi-agent orchestration with parallel tool execution:

- **Movie Booking System**: Search movies, book tickets
- **Event Management**: Send invitations, schedule meetings
- **Multi-Agent Coordination**: Automatic agent transfers
- **Parallel Tool Calls**: Multiple tools executing simultaneously
- **Session Management**: Persistent user preferences

```bash
node examples/subagents-parallel.js
```

**Features Shown:**

- 4 specialized agents (Movie, Invitation, Scheduling, Time)
- 6 custom tools with proper JSDoc annotations
- Automatic agent transfers without manual setup
- Parallel tool execution for complex workflows
- Session persistence across conversations
- Real-world event planning scenarios

## Key Concepts Demonstrated

### Custom Tools

All examples show how to create custom tools with proper JSDoc annotations:

```javascript
function myCustomTool({ parameter }) {
  /**
   * @param {string} parameter - Description of parameter
   * @description Description of what the tool does
   */
  return new Result({ value: "Tool result" });
}
```

### Automatic Multi-Agent Transfers

The multi-agent example shows how agents automatically transfer to each other:

```javascript
const coordinator = new Agent({
  name: "Coordinator",
  instructions: "Route weather questions to WeatherSpecialist...",
  functions: [], // transferToAgent automatically added
  subAgents: [weatherAgent, mathAgent, timeAgent],
});
```

### Session Management

Persistent data across conversations:

```javascript
const session = new Session();
await session.set("user_preferences", { theme: "dark" });
const preferences = await session.get("user_preferences");
```

### Tool Confirmation

Require user confirmation for sensitive operations:

```javascript
new ToolConfirmation({
  tool: sendEmail,
  message: "⚠️ Confirm sending email?",
});
```

## Running Examples

Each example is self-contained and can be run independently:

```bash
# Basic agent with custom tools
node examples/basic-agent.js

# Multi-agent system with automatic transfers
node examples/multi-agent-system.js

# Advanced features (sessions, confirmations, callbacks)
node examples/advanced-features.js

# Complex subagents with parallel tool calls
node examples/subagents-parallel.js
```

## Expected Output

Each example will show:

- 🤖 Agent responses
- 💰 Cost tracking
- 🔄 Lifecycle callback messages (in advanced example)
- ⚠️ Confirmation prompts (in advanced example)
- 📊 Session data (in advanced example)

## Troubleshooting

If you encounter errors:

1. **API Key Issues**: Ensure your `.env` file has valid API keys
2. **Network Issues**: Check your internet connection for web search tools
3. **LLM Endpoint**: Verify your OpenAI endpoint is accessible
4. **Dependencies**: Run `npm install` to ensure all packages are installed

For more information, see the main [README](../README.md).
