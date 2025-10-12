require("dotenv").config();
const OpenAI = require("openai");
const {
  Agent,
  AgentController,
  Result,
  Session,
  ToolConfirmation,
} = require("agents-js");
const { serperSearch, getCurrentTime } = require("agents-js/tools");

const client = new OpenAI({
  apiKey: process.env.OPENAI_API_KEY,
  baseURL: process.env.OPENAI_BASE_URL,
});

const controller = new AgentController(client, {
  apiKeys: {
    serper: process.env.SERPER_API_KEY,
    firecrawl: process.env.FIRECRAWL_API_KEY,
  },
});

// Custom tools for the booking system
function searchMovies({ query, location = "New York" }) {
  /**
   * @param {string} query - Movie search query
   * @param {string} location - Location for movie search
   * @description Search for movies and showtimes
   */
  const mockMovies = [
    {
      title: "The Matrix Resurrections",
      showtimes: ["2:00 PM", "5:30 PM", "8:45 PM"],
      theater: "AMC Times Square",
      price: "$15.99",
    },
    {
      title: "Spider-Man: No Way Home",
      showtimes: ["1:15 PM", "4:30 PM", "7:45 PM", "10:30 PM"],
      theater: "Regal Union Square",
      price: "$16.50",
    },
    {
      title: "Dune",
      showtimes: ["3:00 PM", "6:30 PM", "9:15 PM"],
      theater: "Cinemark 34th Street",
      price: "$14.99",
    },
  ];

  const filteredMovies = mockMovies.filter((movie) =>
    movie.title.toLowerCase().includes(query.toLowerCase())
  );

  return new Result({
    value: `Found ${
      filteredMovies.length
    } movies in ${location}:\n${filteredMovies
      .map(
        (movie) =>
          `🎬 ${movie.title}\n   Theater: ${
            movie.theater
          }\n   Showtimes: ${movie.showtimes.join(", ")}\n   Price: ${
            movie.price
          }`
      )
      .join("\n\n")}`,
  });
}

function bookMovieTicket({ movie, showtime, theater, quantity = 1 }) {
  /**
   * @param {string} movie - Movie title
   * @param {string} showtime - Showtime
   * @param {string} theater - Theater name
   * @param {number} quantity - Number of tickets
   * @description Book movie tickets
   */
  return new Result({
    value: `✅ Booked ${quantity} ticket(s) for "${movie}" at ${theater} for ${showtime}`,
    contextVariables: {
      booking: {
        movie,
        showtime,
        theater,
        quantity,
        bookingId: `BK-${Date.now()}`,
      },
    },
  });
}

function sendInvite({ recipients, event, details }) {
  /**
   * @param {Array<string>} recipients - List of email addresses
   * @param {string} event - Event name
   * @param {string} details - Event details
   * @description Send event invitations
   */
  return new Result({
    value: `📧 Sent invitations to ${recipients.join(", ")} for "${event}"`,
    contextVariables: {
      invitations: {
        recipients,
        event,
        details,
        sentAt: new Date().toISOString(),
      },
    },
  });
}

function scheduleMeeting({ title, date, time, duration, attendees }) {
  /**
   * @param {string} title - Meeting title
   * @param {string} date - Meeting date
   * @param {string} time - Meeting time
   * @param {number} duration - Duration in minutes
   * @param {Array<string>} attendees - List of attendees
   * @description Schedule a meeting
   */
  return new Result({
    value: `📅 Scheduled meeting "${title}" for ${date} at ${time} (${duration} minutes) with ${attendees.join(
      ", "
    )}`,
    contextVariables: {
      meeting: {
        title,
        date,
        time,
        duration,
        attendees,
        meetingId: `MTG-${Date.now()}`,
      },
    },
  });
}

function checkAvailability({ date, time, duration = 60 }) {
  /**
   * @param {string} date - Date to check
   * @param {string} time - Time to check
   * @param {number} duration - Duration in minutes
   * @description Check calendar availability
   */
  const isAvailable = Math.random() > 0.3; // 70% chance of being available

  return new Result({
    value: isAvailable
      ? `✅ Available on ${date} at ${time} for ${duration} minutes`
      : `❌ Not available on ${date} at ${time} - conflict with existing meeting`,
  });
}

// Specialized sub-agents
const movieAgent = new Agent({
  name: "MovieBookingAgent",
  model: "gpt-4o-mini",
  instructions: `You are a movie booking specialist. When asked about movies:
  1. Use searchMovies to find available movies and showtimes
  2. Use bookMovieTicket to make reservations
  3. Always provide clear information about theaters, showtimes, and prices
  4. Ask for confirmation before booking tickets`,
  functions: [searchMovies, bookMovieTicket],
  description: "Expert in movie search and ticket booking",
});

const invitationAgent = new Agent({
  name: "InvitationAgent",
  model: "gpt-4o-mini",
  instructions: `You are an invitation specialist. When asked about sending invites:
  1. Use sendInvite to send event invitations
  2. Always confirm recipient list before sending
  3. Provide clear event details and information`,
  functions: [sendInvite],
  description: "Expert in sending event invitations",
});

const schedulingAgent = new Agent({
  name: "SchedulingAgent",
  model: "gpt-4o-mini",
  instructions: `You are a scheduling specialist. When asked about meetings:
  1. Use checkAvailability to verify calendar availability
  2. Use scheduleMeeting to create meetings
  3. Always check availability before scheduling
  4. Provide clear meeting details and confirmations`,
  functions: [checkAvailability, scheduleMeeting],
  description: "Expert in calendar scheduling and meeting management",
});

const timeAgent = new Agent({
  name: "TimeAgent",
  model: "gpt-4o-mini",
  instructions: `You are a time specialist. When asked about time:
  1. Use getCurrentTime for current time information
  2. Help with timezone conversions and scheduling
  3. Provide accurate time information for planning`,
  functions: [getCurrentTime],
  description: "Expert in time and timezone information",
});

// Manual transferToAgent function for this example
function transferToAgent({ agentName }) {
  /**
   * @param {string} agentName - Name of the agent to transfer to
   * @description Transfer to a specific agent by name
   */
  const availableAgents = [
    movieAgent,
    invitationAgent,
    schedulingAgent,
    timeAgent,
  ];
  const targetAgent = availableAgents.find((a) => a.name === agentName);

  if (targetAgent) {
    return new Result({
      value: `Transferring to ${agentName} for specialized assistance.`,
      agentName: agentName,
    });
  }

  return new Result({
    value: `Error: Agent "${agentName}" not found. Available agents: ${availableAgents
      .map((a) => a.name)
      .join(", ")}`,
  });
}

// Main coordinator agent with parallel tool calls enabled
const coordinator = new Agent({
  name: "EventCoordinator",
  model: "gpt-4o-mini",
  instructions: `You are an event coordination specialist that manages complex event planning:

  ROUTING RULES:
  - Movie-related questions (movies, showtimes, tickets) → transfer to "MovieBookingAgent"
  - Invitation questions (send invites, event invitations) → transfer to "InvitationAgent"
  - Meeting questions (schedule, meetings, calendar) → transfer to "SchedulingAgent"
  - Time questions (time, timezone, current time) → transfer to "TimeAgent"
  - For complex requests involving multiple agents, coordinate between them

  You can handle multiple tasks in parallel when appropriate.
  Always provide clear confirmations and summaries of completed actions.`,
  functions: [transferToAgent], // Manual transferToAgent function
  subAgents: [movieAgent, invitationAgent, schedulingAgent, timeAgent],
  parallelToolCalls: false, // Disable parallel tool execution for debugging
});

async function runBasicExample() {
  console.log("🤖 Subagents Example - Basic Movie Booking\n");

  const messages = [
    { role: "user", content: "I want to see a movie tonight. What's playing?" },
  ];

  try {
    const response = await controller.run(coordinator, messages);
    console.log(
      "🤖 Assistant:",
      response.messages[response.messages.length - 1].content
    );
    console.log(`💰 Cost: $${response.cost.toFixed(4)}\n`);
  } catch (error) {
    console.error("❌ Error:", error.message);
  }
}

async function runComplexExample() {
  console.log("🤖 Subagents Example - Complex Event Planning\n");

  const messages = [
    {
      role: "user",
      content:
        "I want to plan a movie night. First, show me what movies are playing tonight, then help me book tickets for Spider-Man at 7:45 PM.",
    },
  ];

  try {
    const response = await controller.run(coordinator, messages);
    console.log(
      "🤖 Assistant:",
      response.messages[response.messages.length - 1].content
    );
    console.log(`💰 Cost: $${response.cost.toFixed(4)}\n`);
  } catch (error) {
    console.error("❌ Error:", error.message);
  }
}

async function runStreamingExample() {
  console.log("🤖 Subagents Example - Streaming Response\n");

  const messages = [
    {
      role: "user",
      content:
        "Plan a team meeting for next Friday at 2 PM, check everyone's availability, and send out calendar invites to the team.",
    },
  ];

  try {
    console.log("🔄 Starting streaming response...\n");
    const stream = await controller.run(
      coordinator,
      messages,
      {},
      null,
      true,
      true
    );

    for await (const chunk of stream) {
      if (chunk.delim === "start") {
        console.log("🚀 Stream started...\n");
      } else if (chunk.delim === "end") {
        console.log("\n\n✅ Stream completed!");
      } else if (chunk.content) {
        process.stdout.write(chunk.content);
      } else if (chunk.response) {
        console.log(
          `\n💰 Final Cost: $${chunk.response.cost?.toFixed(4) || "0.0000"}`
        );
      }
    }
  } catch (error) {
    console.error("❌ Error:", error.message);
  }
}

async function runSessionExample() {
  console.log("🤖 Subagents Example - Session Management\n");

  const session = new Session();
  await session.set("user_preferences", {
    preferredTheater: "AMC Times Square",
    defaultAttendees: ["alice@example.com", "bob@example.com"],
    timezone: "America/New_York",
  });

  const contextVariables = {
    session: session,
    user_preferences: await session.get("user_preferences"),
  };

  const messages = [
    {
      role: "user",
      content: "Remember my preferences and plan a movie night using them.",
    },
  ];

  try {
    const response = await controller.run(
      coordinator,
      messages,
      contextVariables
    );
    console.log(
      "🤖 Assistant:",
      response.messages[response.messages.length - 1].content
    );
    console.log(`💰 Cost: $${response.cost.toFixed(4)}\n`);

    // Show session data
    console.log("📊 Session Data:");
    console.log("User preferences:", await session.get("user_preferences"));
  } catch (error) {
    console.error("❌ Error:", error.message);
  }
}

async function runAllExamples() {
  console.log("🎬 Subagents with Parallel Tool Calls & Streaming Demo\n");
  console.log("=".repeat(60));

  await runBasicExample();
  await runComplexExample();
  await runStreamingExample();
  await runSessionExample();

  console.log("✅ All subagents examples completed!");
  console.log("\nMake sure you have:");
  console.log("- OPENAI_API_KEY set in .env");
  console.log("- SERPER_API_KEY set in .env (for web search)");
  console.log("- Valid OpenAI endpoint configured");
}

runAllExamples();
