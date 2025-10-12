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
    };
    this.registeredAgents = new Set();
    this.createTransferFunction();
    this.enableLogging = options.enableLogging !== false; // Default to true
  }

  /**
   * Create the automatic transferToAgent function
   */
  createTransferFunction() {
    const controller = this; // Capture the controller reference
    this.transferToAgent = function transferToAgent({ agentName }) {
      /**
       * @param {string} agentName - Name of the agent to transfer to
       * @description Transfer to a specific agent by name (automatically available)
       */
      const targetAgent = controller.findAgentByName(agentName);
      if (targetAgent) {
        return new Result({
          value: `Transferring to ${agentName} for specialized assistance.`,
          agentName: agentName,
        });
      }

      const availableAgents = Array.from(controller.registeredAgents).map(
        (a) => a.name
      );
      return new Result({
        value: `Error: Agent "${agentName}" not found. Available agents: ${availableAgents.join(
          ", "
        )}`,
      });
    };
  }

  /**
   * Find an agent by name from registered agents
   * @param {string} agentName - Name of the agent to find
   * @returns {Agent|null} The agent if found, null otherwise
   */
  findAgentByName(agentName) {
    for (const agent of this.registeredAgents) {
      if (agent.name === agentName) {
        return agent;
      }
      // Check sub-agents recursively
      if (agent.subAgents && agent.subAgents.length > 0) {
        for (const subAgent of agent.subAgents) {
          if (subAgent.name === agentName) {
            return subAgent;
          }
        }
      }
    }
    return null;
  }

  /**
   * Register an agent with this controller
   * @param {Agent} agent - Agent to register
   */
  registerAgent(agent) {
    this.registeredAgents.add(agent);
    // Also register sub-agents
    if (agent.subAgents) {
      agent.subAgents.forEach((subAgent) => {
        this.registeredAgents.add(subAgent);
      });
    }

    // Automatically add all registered agents as sub-agents to enable seamless handoffs
    this.syncSubAgents();
  }

  /**
   * Sync all registered agents as sub-agents for better handoffs
   * This allows any agent to transfer to any other registered agent
   */
  syncSubAgents() {
    const allAgents = Array.from(this.registeredAgents);

    allAgents.forEach((agent) => {
      // Get all other agents (excluding the agent itself)
      const otherAgents = allAgents.filter((a) => a !== agent);

      // Initialize subAgents array if it doesn't exist
      if (!agent.subAgents) {
        agent.subAgents = [];
      }

      // Add agents that aren't already in subAgents
      otherAgents.forEach((otherAgent) => {
        if (!agent.subAgents.some((sa) => sa.name === otherAgent.name)) {
          agent.subAgents.push(otherAgent);
        }
      });
    });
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
   * Update token usage statistics
   * @param {string} model - Model name
   * @param {Object} usage - Usage object from API response
   * @returns {Object} Token usage details
   */
  updateTokenUsage(model, usage) {
    this.tokenUsage.totalInputTokens += usage.prompt_tokens || 0;
    this.tokenUsage.totalOutputTokens += usage.completion_tokens || 0;
    return {
      inputTokens: usage.prompt_tokens || 0,
      outputTokens: usage.completion_tokens || 0,
      totalTokens: usage.total_tokens || 0,
    };
  }

  /**
   * Reset token usage counters
   */
  resetTokenUsage() {
    this.tokenUsage = {
      totalInputTokens: 0,
      totalOutputTokens: 0,
    };
  }

  /**
   * Get current token usage statistics
   * @returns {Object} Token usage details
   */
  getTokenUsage() {
    return { ...this.tokenUsage };
  }

  /**
   * Log a message if logging is enabled
   * @param {string} message - Message to log
   * @param {string} [type='info'] - Log type (info, success, warning, error, transfer)
   */
  log(message, type = "info") {
    if (!this.enableLogging) return;

    const icons = {
      info: "ℹ️",
      success: "✅",
      warning: "⚠️",
      error: "❌",
      transfer: "➡️",
      tool: "🔧",
      agent: "🤖",
    };

    const icon = icons[type] || "ℹ️";
    console.log(`${icon} ${message}`);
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

    // Remove duplicate functions before creating tools
    const uniqueFunctions = agent.functions.filter((f, index, arr) => {
      const name = f instanceof ToolConfirmation ? f.tool.name : f.name;
      return (
        arr.findIndex((func) => {
          const funcName =
            func instanceof ToolConfirmation ? func.tool.name : func.name;
          return funcName === name;
        }) === index
      );
    });

    const tools = uniqueFunctions.map((f) => {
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
      tool_choice: tools.length ? agent.toolChoice || "auto" : undefined,
      // Disable streaming when there are tools to avoid tool call streaming issues
      stream: stream && tools.length === 0,
    };

    // Debug logging for toolChoice issue
    if (debug) {
      console.log(
        "Debug - agent.toolChoice:",
        agent.toolChoice,
        "type:",
        typeof agent.toolChoice
      );
      console.log(
        "Debug - createParams.tool_choice:",
        createParams.tool_choice,
        "type:",
        typeof createParams.tool_choice
      );
      console.log("Debug - tools count:", tools.length);
    }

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

  async handleToolCalls(toolCalls, functions, contextVariables, debug, agent) {
    const functionMap = {};
    // Remove duplicate functions by name to prevent issues
    const uniqueFunctions = functions.filter((f, index, arr) => {
      const name = f instanceof ToolConfirmation ? f.tool.name : f.name;
      return (
        arr.findIndex((func) => {
          const funcName =
            func instanceof ToolConfirmation ? func.tool.name : func.name;
          return funcName === name;
        }) === index
      );
    });

    uniqueFunctions.forEach((f) => {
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

      debugPrint(debug, `Raw tool arguments: "${toolCall.function.arguments}"`);

      // Check if the tool call arguments are complete (valid JSON)
      let args;
      try {
        args = JSON.parse(toolCall.function.arguments);
      } catch (error) {
        debugPrint(
          debug,
          `Incomplete tool call arguments, providing fallback response: ${error.message}`
        );
        // Provide a fallback response to prevent infinite loops
        partialResponse.messages.push({
          role: "tool",
          tool_call_id: toolCall.id,
          content:
            "Tool call incomplete, please try again with complete arguments.",
        });
        continue;
      }

      debugPrint(debug, `Processing tool call: ${name} with arguments`, args);
      this.log(`Calling tool: ${name}`, "tool");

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
        this.log(
          `Transferring from ${agent.name} to ${result.agent.name}`,
          "transfer"
        );
        partialResponse.agent = result.agent;
      }

      if (result.agentName) {
        // Find the agent by name from available agents
        const availableAgents = [agent, ...(agent.subAgents || [])];
        const targetAgent = availableAgents.find(
          (a) => a.name === result.agentName
        );
        if (targetAgent) {
          this.log(
            `Transferring from ${agent.name} to ${targetAgent.name}`,
            "transfer"
          );
          partialResponse.agent = targetAgent;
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
    // Register the agent with this controller
    this.registerAgent(agent);

    // Add transferToAgent function to agent's functions if not already present
    if (!agent.functions.some((f) => f.name === "transferToAgent")) {
      agent.functions = [this.transferToAgent, ...agent.functions];
    }
    agent.instructions =
      agent.instructions +
      `\n\nIMPORTANT: When you need to transfer to another agent, you MUST call the transferToAgent function immediately. DO NOT just say you will transfer - actually call the function. Available agents: ${Array.from(
        this.registeredAgents
      )
        .map((a) => a.name)
        .join(", ")}`;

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

      // Check if completion is a stream or a regular response
      if (completion[Symbol.asyncIterator]) {
        // It's a stream
        for await (const chunk of completion) {
          const delta = chunk.choices[0].delta;
          if (delta.role === "assistant") {
            delta.sender = activeAgent.name;
          }
          yield delta;
          delete delta.role;
          delete delta.sender;
          mergeChunk(message, delta);
        }
      } else {
        // It's a regular response, convert to delta format
        const response = completion;
        const delta = {
          content: response.choices[0].message.content,
          role: "assistant",
          sender: activeAgent.name,
        };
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
        activeAgent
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
    // Register the agent with this controller
    this.registerAgent(agent);

    // Add transferToAgent function to agent's functions if not already present
    if (!agent.functions.some((f) => f.name === "transferToAgent")) {
      agent.functions = [this.transferToAgent, ...agent.functions];
    }
    agent.instructions =
      agent.instructions +
      `\n\nIMPORTANT: When you need to transfer to another agent, you MUST call the transferToAgent function immediately. DO NOT just say you will transfer - actually call the function. Available agents: ${Array.from(
        this.registeredAgents
      )
        .map((a) => a.name)
        .join(", ")}`;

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

    this.log(`Starting with agent: ${activeAgent.name}`, "agent");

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
        activeAgent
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
