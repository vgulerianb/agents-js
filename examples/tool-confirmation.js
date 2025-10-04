require("dotenv").config();
const OpenAI = require("openai");
const {
  Agent,
  AgentController,
  Result,
  ToolConfirmation,
} = require("../src/index");
const readline = require("readline");

const client = new OpenAI({
  apiKey: process.env.OPENAI_API_KEY,
  baseURL: process.env.OPENAI_BASE_URL,
});

function deleteFile({ filename }) {
  return new Result({
    value: `File "${filename}" has been deleted successfully.`,
  });
}

async function confirmationHandler(toolName, args, message) {
  const rl = readline.createInterface({
    input: process.stdin,
    output: process.stdout,
  });

  return new Promise((resolve) => {
    console.log(`\n${message}`);
    console.log(`Tool: ${toolName}`);
    console.log(`Arguments:`, JSON.stringify(args, null, 2));

    rl.question("Proceed? (yes/no): ", (answer) => {
      rl.close();
      resolve(answer.toLowerCase() === "yes" || answer.toLowerCase() === "y");
    });
  });
}

const controller = new AgentController(client, {
  confirmationHandler: confirmationHandler,
});

const agent = new Agent({
  name: "FileAgent",
  model: "gpt-4o-mini",
  instructions:
    "You are a file management assistant. You can delete files when requested.",
  functions: [
    new ToolConfirmation({
      tool: deleteFile,
      message:
        "⚠️  DANGEROUS OPERATION: Are you sure you want to delete this file?",
    }),
  ],
});

async function main() {
  const messages = [
    { role: "user", content: "Please delete the file named 'old_data.txt'" },
  ];

  console.log("Running agent with tool confirmation...\n");

  const response = await controller.run(agent, messages);

  console.log("\n=== Response ===");
  console.log(response.messages[response.messages.length - 1].content);
}

main().catch(console.error);
