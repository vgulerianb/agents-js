class Agent {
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

class Result {
  constructor({ value = "", agent = null, contextVariables = {} } = {}) {
    this.value = value;
    this.agent = agent;
    this.contextVariables = contextVariables;
  }
}

class Response {
  constructor({ 
    messages = [], 
    agent = null, 
    contextVariables = {},
    tokenUsage = null,
    cost = null,
  } = {}) {
    this.messages = messages;
    this.agent = agent;
    this.contextVariables = contextVariables;
    this.tokenUsage = tokenUsage;
    this.cost = cost;
  }
}

class Session {
  constructor({ id = null, storage = null } = {}) {
    this.id = id || `session_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
    this.storage = storage || new MemoryStorage();
    this.data = {};
  }

  async get(key) {
    if (this.storage) {
      return await this.storage.get(this.id, key);
    }
    return this.data[key];
  }

  async set(key, value) {
    if (this.storage) {
      await this.storage.set(this.id, key, value);
    } else {
      this.data[key] = value;
    }
  }

  async delete(key) {
    if (this.storage) {
      await this.storage.delete(this.id, key);
    } else {
      delete this.data[key];
    }
  }

  async clear() {
    if (this.storage) {
      await this.storage.clear(this.id);
    } else {
      this.data = {};
    }
  }
}

class MemoryStorage {
  constructor() {
    this.store = {};
  }

  async get(sessionId, key) {
    return this.store[sessionId]?.[key];
  }

  async set(sessionId, key, value) {
    if (!this.store[sessionId]) {
      this.store[sessionId] = {};
    }
    this.store[sessionId][key] = value;
  }

  async delete(sessionId, key) {
    if (this.store[sessionId]) {
      delete this.store[sessionId][key];
    }
  }

  async clear(sessionId) {
    delete this.store[sessionId];
  }
}

class ToolConfirmation {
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
