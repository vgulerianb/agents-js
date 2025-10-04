const {
  Agent,
  Result,
  Response,
  Session,
  MemoryStorage,
  ToolConfirmation,
} = require("./types");
const { debugPrint, mergeChunk, functionToJson } = require("./utils");
const CTX_VARS_NAME = "context_variables";

const TOKEN_COSTS = {
  "gpt-4": { input: 0.03, output: 0.06 },
  "gpt-4-turbo": { input: 0.01, output: 0.03 },
  "gpt-4o": { input: 0.005, output: 0.015 },
  "gpt-4o-mini": { input: 0.00015, output: 0.0006 },
  "gpt-3.5-turbo": { input: 0.0005, output: 0.0015 },
};

/**
 * @typedef {Object} AgentControllerOptions
 * @property {Function} [confirmationHandler] - Handler for tool confirmation prompts
 * @property {Object<string, string>} [apiKeys] - API keys for external services
 */

/**
 * Controller class for managing agent execution and interactions
 */
class AgentController {
  /**
   * @param {any} client - OpenAI client instance
   * @param {AgentControllerOptions} [options={}] - Controller options
   */
  constructor(client = null, options = {}) {
    this.client = client;
    this.confirmationHandler = options.confirmationHandler || null;
    this.apiKeys = options.apiKeys || {};
    this.tokenUsage = {
      totalInputTokens: 0,
      totalOutputTokens: 0,
      requests: 0,
    };
  }

  /**
   * Set an API key for an external service
   * @param {string} service - Service name (e.g., "serper", "firecrawl")
   * @param {string} key - API key
   */
  setApiKey(service, key) {
    this.apiKeys[service] = key;
  }

  /**
   * Get an API key for an external service
   * @param {string} service - Service name
   * @returns {string|undefined} API key or undefined if not found
   */
  getApiKey(service) {
    return (
      this.apiKeys[service] || process.env[`${service.toUpperCase()}_API_KEY`]
    );
  }

  /**
   * Calculate token usage details
   * @param {string} model - Model name
   * @param {number} inputTokens - Input token count
   * @param {number} outputTokens - Output token count
   * @returns {Object} Token usage details (input and output tokens only)
   */
  calculateCost(model, inputTokens, outputTokens) {
    return {
      inputTokens,
      outputTokens,
      totalTokens: inputTokens + outputTokens,
    };
  }

  /**
   * Update token usage statistics
   * @param {string} model - Model name
   * @param {Object} usage - Usage object from API response
   * @returns {Object} Token usage details
   */
  updateTokenUsage(model, usage) {
    const tokenDetails = this.calculateCost(
      model,
      usage.prompt_tokens || 0,
      usage.completion_tokens || 0
    );
    this.tokenUsage.totalInputTokens += usage.prompt_tokens || 0;
    this.tokenUsage.totalOutputTokens += usage.completion_tokens || 0;
    return {
      inputTokens: usage.prompt_tokens || 0,
      outputTokens: usage.completion_tokens || 0,
      totalTokens: usage.total_tokens || 0,
      ...tokenDetails,
    };
  }

  /**
   * Reset token usage counters
   */
  resetTokenUsage() {
    this.tokenUsage = {
      totalInputTokens: 0,
      totalOutputTokens: 0,
      requests: 0,
    };
  }

  /**
   * Get current token usage statistics
   * @returns {Object} Token usage details
   */
  getTokenUsage() {
    return { ...this.tokenUsage };
  }

  determineNextAgent(currentAgent, messages, currentResult) {
    // Get the latest user message
    const latestMessage = messages[messages.length - 1];
    if (!latestMessage || latestMessage.role !== "user") {
      return null;
    }

    const userQuery = latestMessage.content.toLowerCase();

    // Get available agents
    const availableAgents = [currentAgent, ...(currentAgent.subAgents || [])];

    // Simple keyword-based routing
    if (
      userQuery.includes("weather") ||
      userQuery.includes("temperature") ||
      userQuery.includes("forecast")
    ) {
      return availableAgents.find((a) => a.name === "WeatherSpecialist");
    }

    if (
      userQuery.includes("time") ||
      userQuery.includes("clock") ||
      userQuery.includes("hour")
    ) {
      return availableAgents.find((a) => a.name === "TimeSpecialist");
    }

    if (
      userQuery.includes("calculate") ||
      userQuery.includes("math") ||
      userQuery.includes("add") ||
      userQuery.includes("subtract") ||
      userQuery.includes("multiply") ||
      userQuery.includes("divide")
    ) {
      return availableAgents.find((a) => a.name === "CalculationSpecialist");
    }

    // Default to current agent if no specific routing matches
    return null;
  }

  async getChatCompletion(
    agent,
    history,
    contextVariables,
    modelOverride,
    stream,
    debug
  ) {
    const defaultContextVars = new Proxy(
      {},
      {
        get: (target, prop) => (prop in target ? target[prop] : ""),
      }
    );

    const ctx = { ...defaultContextVars, ...contextVariables };
    const instructions =
      typeof agent.instructions === "function"
        ? agent.instructions(ctx)
        : agent.instructions;

    const messages = [{ role: "system", content: instructions }, ...history];

    debugPrint(debug, "Getting chat completion for...:", messages);

    const tools = agent.functions.map((f) => {
      if (f instanceof ToolConfirmation) {
        return functionToJson(f.tool);
      }
      return functionToJson(f);
    });

    tools.forEach((tool) => {
      const params = tool.function.parameters;
      delete params.properties[CTX_VARS_NAME];
      const reqIndex = params.required.indexOf(CTX_VARS_NAME);
      if (reqIndex > -1) params.required.splice(reqIndex, 1);
    });

    const createParams = {
      model: modelOverride || agent.model,
      messages,
      tools: tools.length ? tools : undefined,
      tool_choice: agent.toolChoice,
      stream,
    };

    if (tools.length) {
      createParams.parallel_tool_calls = agent.parallelToolCalls;
    }

    if (agent.beforeModel) {
      const beforeResult = await agent.beforeModel({
        agent,
        messages,
        contextVariables: ctx,
      });
      if (beforeResult) {
        return beforeResult;
      }
    }

    const completion = await this.client.chat.completions.create(createParams);

    if (agent.afterModel && !stream) {
      const afterResult = await agent.afterModel({
        agent,
        messages,
        response: completion,
        contextVariables: ctx,
      });
      if (afterResult) {
        return afterResult;
      }
    }

    return completion;
  }

  handleFunctionResult(result, debug) {
    if (result instanceof Result) {
      return result;
    }

    if (result instanceof Agent) {
      return new Result({
        value: JSON.stringify({ assistant: result.name }),
        agent: result,
      });
    }

    try {
      return new Result({ value: String(result) });
    } catch (e) {
      const errorMessage = `Failed to cast response to string: ${result}. Make sure agent functions return a string or Result object. Error: ${e.message}`;
      debugPrint(debug, errorMessage);
      throw new TypeError(errorMessage);
    }
  }

  async handleToolCalls(toolCalls, functions, contextVariables, debug, agent, messages = []) {
    const functionMap = {};
    functions.forEach((f) => {
      if (f instanceof ToolConfirmation) {
        functionMap[f.tool.name] = f;
      } else {
        functionMap[f.name] = f;
      }
    });

    const partialResponse = new Response({
      messages: [],
      contextVariables: {},
    });

    for (const toolCall of toolCalls) {
      const name = toolCall.function.name;

      if (!(name in functionMap)) {
        debugPrint(debug, `Tool ${name} not found in function map.`);
        partialResponse.messages.push({
          role: "tool",
          tool_call_id: toolCall.id,
          tool_name: name,
          content: `Error: Tool ${name} not found.`,
        });
        continue;
      }

      const args = JSON.parse(toolCall.function.arguments);
      debugPrint(debug, `Processing tool call: ${name} with arguments`, args);

      let funcToCall = functionMap[name];
      let requiresConfirmation = false;

      if (funcToCall instanceof ToolConfirmation) {
        requiresConfirmation = true;
        const confirmMessage =
          funcToCall.message || `Confirm execution of ${name}?`;

        if (!funcToCall.autoConfirm && this.confirmationHandler) {
          const confirmed = await this.confirmationHandler(
            name,
            args,
            confirmMessage
          );
          if (!confirmed) {
            partialResponse.messages.push({
              role: "tool",
              tool_call_id: toolCall.id,
              tool_name: name,
              content: `Tool execution cancelled by user.`,
            });
            continue;
          }
        }
        funcToCall = funcToCall.tool;
      }

      if (agent?.beforeTool) {
        const beforeResult = await agent.beforeTool(
          name,
          args,
          contextVariables
        );
        if (beforeResult === false) {
          partialResponse.messages.push({
            role: "tool",
            tool_call_id: toolCall.id,
            tool_name: name,
            content: `Tool execution prevented by beforeTool callback.`,
          });
          continue;
        }
      }

      const funcString = funcToCall.toString();
      if (funcString.includes(CTX_VARS_NAME)) {
        const contextWithController = {
          ...contextVariables,
          _controller: this,
        };
        args[CTX_VARS_NAME] = contextWithController;
      }

      const rawResult = await funcToCall(args);
      const result = this.handleFunctionResult(rawResult, debug);

      if (agent?.afterTool) {
        await agent.afterTool(name, args, result, contextVariables);
      }

      partialResponse.messages.push({
        role: "tool",
        tool_call_id: toolCall.id,
        tool_name: name,
        content: result.value,
      });

      partialResponse.contextVariables = {
        ...partialResponse.contextVariables,
        ...result.contextVariables,
      };

      if (result.agent) {
        partialResponse.agent = result.agent;
      }

      if (result.agentName) {
        // Find the agent by name from available agents
        const availableAgents = [agent, ...(agent.subAgents || [])];
        const targetAgent = availableAgents.find(
          (a) => a.name === result.agentName
        );
        if (targetAgent) {
          partialResponse.agent = targetAgent;
        }
      }

      // Auto-routing based on conversation context if no explicit transfer
      if (!partialResponse.agent && !result.agent && !result.agentName) {
        const nextAgent = this.determineNextAgent(agent, messages, result);
        if (nextAgent) {
          partialResponse.agent = nextAgent;
        }
      }
    }

    return partialResponse;
  }

  async *runAndStream(
    agent,
    messages,
    contextVariables = {},
    modelOverride = null,
    debug = false,
    maxTurns = Infinity,
    executeTools = true
  ) {
    let activeAgent = agent;
    const ctx = { ...contextVariables };
    const history = [...messages];
    const initLen = messages.length;

    while (history.length - initLen < maxTurns) {
      const message = {
        content: "",
        sender: agent.name,
        role: "assistant",
        function_call: null,
        tool_calls: new Proxy(
          {},
          {
            get: (target, prop) =>
              target[prop] || {
                function: { arguments: "", name: "" },
                id: "",
                type: "",
              },
          }
        ),
      };

      const completion = await this.getChatCompletion(
        activeAgent,
        history,
        ctx,
        modelOverride,
        true,
        debug
      );

      yield { delim: "start" };
      for await (const chunk of completion) {
        const delta = JSON.parse(chunk.choices[0].delta.toJSON());
        if (delta.role === "assistant") {
          delta.sender = activeAgent.name;
        }
        yield delta;
        delete delta.role;
        delete delta.sender;
        mergeChunk(message, delta);
      }
      yield { delim: "end" };

      message.tool_calls = Object.values(message.tool_calls);
      if (!message.tool_calls.length) {
        message.tool_calls = null;
      }

      debugPrint(debug, "Received completion:", message);
      history.push(message);

      if (!message.tool_calls || !executeTools) {
        debugPrint(debug, "Ending turn.");
        break;
      }

      const toolCalls = message.tool_calls.map((toolCall) => ({
        id: toolCall.id,
        function: {
          arguments: toolCall.function.arguments,
          name: toolCall.function.name,
        },
        type: toolCall.type,
      }));

      const partialResponse = await this.handleToolCalls(
        toolCalls,
        activeAgent.functions,
        ctx,
        debug,
        activeAgent,
        history
      );

      history.push(...partialResponse.messages);
      Object.assign(ctx, partialResponse.contextVariables);

      if (partialResponse.agent) {
        activeAgent = partialResponse.agent;
      }
    }

    yield {
      response: new Response({
        messages: history.slice(initLen),
        agent: activeAgent,
        contextVariables: ctx,
        tokenUsage: this.getTokenUsage(),
      }),
    };
  }

  /**
   * Run an agent with the provided messages
   * @param {Agent} agent - Agent to run
   * @param {Array<Object>} messages - Message history
   * @param {Object} [contextVariables={}] - Context variables
   * @param {string|null} [modelOverride=null] - Override agent's model
   * @param {boolean} [stream=false] - Enable streaming
   * @param {boolean} [debug=false] - Enable debug logging
   * @param {number} [maxTurns=Infinity] - Maximum conversation turns
   * @param {boolean} [executeTools=true] - Execute tool calls
   * @returns {Promise<Response>|AsyncGenerator} Response or stream
   */
  async run(
    agent,
    messages,
    contextVariables = {},
    modelOverride = null,
    stream = false,
    debug = false,
    maxTurns = Infinity,
    executeTools = true
  ) {
    if (stream) {
      return this.runAndStream(
        agent,
        messages,
        contextVariables,
        modelOverride,
        debug,
        maxTurns,
        executeTools
      );
    }

    let activeAgent = agent;
    const ctx = { ...contextVariables };
    const history = [...messages];
    const initLen = messages.length;

    while (history.length - initLen < maxTurns && activeAgent) {
      const completion = await this.getChatCompletion(
        activeAgent,
        history,
        ctx,
        modelOverride,
        stream,
        debug
      );

      const message = completion.choices[0].message;

      if (completion.usage) {
        this.updateTokenUsage(
          modelOverride || activeAgent.model,
          completion.usage
        );
      }

      debugPrint(debug, "Received completion:", message);
      message.sender = activeAgent.name;
      history.push(JSON.parse(JSON.stringify(message)));

      if (!message.tool_calls || !executeTools) {
        debugPrint(debug, "Ending turn.");
        break;
      }

      const partialResponse = await this.handleToolCalls(
        message.tool_calls,
        activeAgent.functions,
        ctx,
        debug,
        activeAgent,
        history
      );

      history.push(...partialResponse.messages);
      Object.assign(ctx, partialResponse.contextVariables);

      if (partialResponse.agent) {
        activeAgent = partialResponse.agent;
      }
    }

    const tokenUsage = this.getTokenUsage();

    return new Response({
      messages: history.slice(initLen),
      agent: activeAgent,
      contextVariables: ctx,
      tokenUsage: tokenUsage,
      totalTokens: tokenUsage.totalInputTokens + tokenUsage.totalOutputTokens,
    });
  }
}

module.exports = {
  Agent,
  Result,
  Response,
  Session,
  MemoryStorage,
  ToolConfirmation,
  AgentController,
};
