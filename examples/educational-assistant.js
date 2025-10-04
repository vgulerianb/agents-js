require("dotenv").config();
const OpenAI = require("openai");
const { Agent, AgentController } = require("../src/index");
const { serperSearch, calculate, getCurrentTime } = require("../src/tools");

const client = new OpenAI({
  apiKey: process.env.OPENAI_API_KEY,
  baseURL: process.env.OPENAI_BASE_URL,
});

const controller = new AgentController(client);

const educationalAgent = new Agent({
  name: "EducationalAssistant",
  model: "gpt-4o-mini",
  instructions: `You are an educational assistant that helps students and learners with:
  1. Researching academic topics and current events (use serperSearch tool)
  2. Solving math problems and explaining concepts (use calculate tool)
  3. Providing study tips and learning strategies
  4. Explaining complex topics in simple terms

  ALWAYS use the appropriate tools:
  - For research questions, use serperSearch
  - For math problems, use calculate
  - For time-related questions, use getCurrentTime

  Always explain your reasoning step-by-step and provide additional learning resources when helpful.`,
  functions: [serperSearch, calculate, getCurrentTime],
});

async function example1_MathTutor() {
  console.log("=== Example 1: Math Problem Solving ===\n");

  const messages = [
    {
      role: "user",
      content:
        "Solve this algebra problem: If 2x + 5 = 13, what is x? Show your work step by step.",
    },
  ];

  const response = await controller.run(educationalAgent, messages);
  console.log(
    "Assistant:",
    response.messages[response.messages.length - 1].content
  );

  console.log(`\nCost: $${response.cost?.toFixed(4) || "0.0000"}`);
}

async function example2_HistoryResearch() {
  console.log("\n=== Example 2: Historical Research ===\n");

  const messages = [
    {
      role: "user",
      content:
        "Research the causes of World War I. What were the main factors that led to the outbreak of war in 1914?",
    },
  ];

  const response = await controller.run(educationalAgent, messages);
  console.log(
    "Assistant:",
    response.messages[response.messages.length - 1].content.substring(0, 500) +
      "..."
  );

  console.log(`\nCost: $${response.cost?.toFixed(4) || "0.0000"}`);
}

async function example3_ScienceExplanation() {
  console.log("\n=== Example 3: Scientific Concept Explanation ===\n");

  const messages = [
    {
      role: "user",
      content:
        "Explain photosynthesis in simple terms. What are the key inputs and outputs, and why is it important for life on Earth?",
    },
  ];

  const response = await controller.run(educationalAgent, messages);
  console.log(
    "Assistant:",
    response.messages[response.messages.length - 1].content
  );

  console.log(`\nCost: $${response.cost?.toFixed(4) || "0.0000"}`);
}

async function example4_StudyPlanning() {
  console.log("\n=== Example 4: Study Schedule Planning ===\n");

  const messages = [
    {
      role: "user",
      content:
        "I have a big exam in 2 weeks. I need to study 4 subjects: Math, Physics, Chemistry, and Biology. Each subject needs 10 hours of study time. How should I distribute my study time across the 14 days?",
    },
  ];

  const response = await controller.run(educationalAgent, messages);
  console.log(
    "Assistant:",
    response.messages[response.messages.length - 1].content
  );

  console.log(`\nCost: $${response.cost?.toFixed(4) || "0.0000"}`);
}

async function example5_LanguageLearning() {
  console.log("\n=== Example 5: Language Learning Helper ===\n");

  const messages = [
    {
      role: "user",
      content:
        "Help me learn basic Spanish. What's the difference between 'ser' and 'estar'? Give me 5 example sentences for each verb.",
    },
  ];

  const response = await controller.run(educationalAgent, messages);
  console.log(
    "Assistant:",
    response.messages[response.messages.length - 1].content
  );

  console.log(`\nCost: $${response.cost?.toFixed(4) || "0.0000"}`);
}

async function main() {
  console.log("📚 Educational Assistant Examples");
  console.log("=" * 50);

  try {
    await example1_MathTutor();
    await example2_HistoryResearch();
    await example3_ScienceExplanation();
    await example4_StudyPlanning();
    await example5_LanguageLearning();

    console.log("\n" + "=" * 50);
    console.log("✅ All educational examples completed successfully!");
  } catch (error) {
    console.error("❌ Error running examples:", error.message);
    console.log("\nMake sure you have:");
    console.log("- OPENAI_API_KEY set in .env");
    console.log("- SERPER_API_KEY set in .env (for research examples)");
    console.log("- Valid OpenAI endpoint configured");
  }
}

main();
