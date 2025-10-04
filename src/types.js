/**
 * @typedef {Object} AgentConfig
 * @property {string} [name="Agent"] - Name of the agent
 * @property {string} [model="gpt-4o-mini"] - Model to use (e.g., "gpt-4", "gpt-4o-mini")
 * @property {string|Function} [instructions="You are a helpful agent."] - Instructions for the agent or function returning instructions
 * @property {Array<Function|ToolConfirmation>} [functions=[]] - Tools/functions the agent can use
 * @property {string|null} [toolChoice=null] - Tool choice strategy
 * @property {boolean} [parallelToolCalls=true] - Whether to allow parallel tool calls
 * @property {Function|null} [beforeModel=null] - Callback before model call
 * @property {Function|null} [afterModel=null] - Callback after model response
 * @property {Function|null} [beforeTool=null] - Callback before tool execution
 * @property {Function|null} [afterTool=null] - Callback after tool completion
 * @property {Array<Agent>} [subAgents=[]] - Sub-agents for hierarchical systems
 * @property {string} [description=""] - Description of the agent's capabilities
 */

/**
 * Agent class for defining AI agents with specific capabilities
 */
class Agent {
  /**
   * @param {AgentConfig} config - Agent configuration
   */
  constructor({
    name = "Agent",
    model = "gpt-4o-mini",
    instructions = "You are a helpful agent.",
    functions = [],
    toolChoice = null,
    parallelToolCalls = true,
    beforeModel = null,
    afterModel = null,
    beforeTool = null,
    afterTool = null,
    subAgents = [],
    description = "",
  } = {}) {
    this.name = name;
    this.model = model;
    this.instructions = instructions;
    this.functions = functions;
    this.toolChoice = toolChoice;
    this.parallelToolCalls = parallelToolCalls;
    this.beforeModel = beforeModel;
    this.afterModel = afterModel;
    this.beforeTool = beforeTool;
    this.afterTool = afterTool;
    this.subAgents = subAgents;
    this.description = description;
  }
}

/**
 * @typedef {Object} ResultConfig
 * @property {string} [value=""] - Result value to return to the model
 * @property {Agent|null} [agent=null] - Agent to transfer to (for agent handoffs)
 * @property {string|null} [agentName=null] - Name of agent to transfer to (for dynamic handoffs)
 * @property {Object} [contextVariables={}] - Context variables to update
 */

/**
 * Result class for function/tool return values
 */
class Result {
  /**
   * @param {ResultConfig} config - Result configuration
   */
  constructor({
    value = "",
    agent = null,
    agentName = null,
    contextVariables = {},
  } = {}) {
    this.value = value;
    this.agent = agent;
    this.agentName = agentName;
    this.contextVariables = contextVariables;
  }
}

/**
 * @typedef {Object} TokenUsage
 * @property {number} totalInputTokens - Total input tokens used
 * @property {number} totalOutputTokens - Total output tokens used
 * @property {number} totalCost - Total cost in USD
 */

/**
 * @typedef {Object} ResponseConfig
 * @property {Array<Object>} [messages=[]] - Messages in the conversation
 * @property {Agent|null} [agent=null] - Active agent
 * @property {Object} [contextVariables={}] - Context variables
 * @property {TokenUsage|null} [tokenUsage=null] - Token usage statistics
 * @property {number|null} [totalTokens=null] - Total tokens used
 */

/**
 * Response class for agent execution results
 */
class Response {
  /**
   * @param {ResponseConfig} config - Response configuration
   */
  constructor({
    messages = [],
    agent = null,
    contextVariables = {},
    tokenUsage = null,
    totalTokens = null,
  } = {}) {
    this.messages = messages;
    this.agent = agent;
    this.contextVariables = contextVariables;
    this.tokenUsage = tokenUsage;
    this.totalTokens = totalTokens;
  }
}

/**
 * @typedef {Object} SessionConfig
 * @property {string|null} [id=null] - Session ID (auto-generated if not provided)
 * @property {MemoryStorage|null} [storage=null] - Storage backend
 */

/**
 * Session class for managing conversation state
 */
class Session {
  /**
   * @param {SessionConfig} config - Session configuration
   */
  constructor({ id = null, storage = null } = {}) {
    this.id =
      id || `session_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
    this.storage = storage || new MemoryStorage();
    this.data = {};
  }

  /**
   * Get a value from session storage
   * @param {string} key - Key to retrieve
   * @returns {Promise<any>} Value associated with key
   */
  async get(key) {
    if (this.storage) {
      return await this.storage.get(this.id, key);
    }
    return this.data[key];
  }

  /**
   * Set a value in session storage
   * @param {string} key - Key to set
   * @param {any} value - Value to store
   * @returns {Promise<void>}
   */
  async set(key, value) {
    if (this.storage) {
      await this.storage.set(this.id, key, value);
    } else {
      this.data[key] = value;
    }
  }

  /**
   * Delete a value from session storage
   * @param {string} key - Key to delete
   * @returns {Promise<void>}
   */
  async delete(key) {
    if (this.storage) {
      await this.storage.delete(this.id, key);
    } else {
      delete this.data[key];
    }
  }

  /**
   * Clear all session data
   * @returns {Promise<void>}
   */
  async clear() {
    if (this.storage) {
      await this.storage.clear(this.id);
    } else {
      this.data = {};
    }
  }
}

/**
 * In-memory storage for session data
 */
class MemoryStorage {
  constructor() {
    /** @type {Object<string, Object>} */
    this.store = {};
  }

  /**
   * Get a value from storage
   * @param {string} sessionId - Session ID
   * @param {string} key - Key to retrieve
   * @returns {Promise<any>} Value associated with key
   */
  async get(sessionId, key) {
    return this.store[sessionId]?.[key];
  }

  /**
   * Set a value in storage
   * @param {string} sessionId - Session ID
   * @param {string} key - Key to set
   * @param {any} value - Value to store
   * @returns {Promise<void>}
   */
  async set(sessionId, key, value) {
    if (!this.store[sessionId]) {
      this.store[sessionId] = {};
    }
    this.store[sessionId][key] = value;
  }

  /**
   * Delete a value from storage
   * @param {string} sessionId - Session ID
   * @param {string} key - Key to delete
   * @returns {Promise<void>}
   */
  async delete(sessionId, key) {
    if (this.store[sessionId]) {
      delete this.store[sessionId][key];
    }
  }

  /**
   * Clear all data for a session
   * @param {string} sessionId - Session ID
   * @returns {Promise<void>}
   */
  async clear(sessionId) {
    delete this.store[sessionId];
  }
}

/**
 * @typedef {Object} ToolConfirmationConfig
 * @property {Function} tool - Function to wrap with confirmation
 * @property {string|null} [message=null] - Confirmation message to display
 * @property {boolean} [autoConfirm=false] - Whether to auto-confirm (for testing)
 */

/**
 * Wrapper for tools that require human confirmation before execution
 */
class ToolConfirmation {
  /**
   * @param {ToolConfirmationConfig} config - Tool confirmation configuration
   */
  constructor({ tool, message = null, autoConfirm = false } = {}) {
    this.tool = tool;
    this.message = message;
    this.autoConfirm = autoConfirm;
    this.requiresConfirmation = true;
  }
}

module.exports = {
  Agent,
  Result,
  Response,
  Session,
  MemoryStorage,
  ToolConfirmation,
};
