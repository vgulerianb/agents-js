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

  // If query is generic like "movies playing tonight", return all movies
  const filteredMovies =
    query.toLowerCase().includes("tonight") ||
    query.toLowerCase().includes("movies")
      ? mockMovies
      : mockMovies.filter((movie) =>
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
    value: `📧 Sent invitations to ${
      recipients ? recipients.join(", ") : "no recipients specified"
    } for "${event}"`,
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
    value: `📅 Scheduled meeting "${title}" for ${date} at ${time} (${duration} minutes) with ${
      attendees ? attendees.join(", ") : "no attendees specified"
    }`,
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
  instructions: `You are a movie booking specialist. You MUST use your tools when asked about movies:

  CRITICAL: Always use the searchMovies tool first when asked about movies or showtimes.
  CRITICAL: Use bookMovieTicket tool when asked to book tickets.
  
  Process:
  1. IMMEDIATELY call searchMovies with query="movies playing tonight" and location="New York"
  2. Show the results to the user
  3. If user wants to book, call bookMovieTicket with the details
  
  Do NOT ask for location or other details - use the tools directly with default values.`,
  functions: [searchMovies, bookMovieTicket],
  description: "Expert in movie search and ticket booking",
});

const invitationAgent = new Agent({
  name: "InvitationAgent",
  model: "gpt-4o-mini",
  instructions: `You are an invitation specialist. You MUST use your tools when asked about invitations:

  CRITICAL: Always use the sendInvite tool when asked to send invitations.
  
  Process:
  1. IMMEDIATELY call sendInvite with the provided recipients and event details
  2. Use default event details if not specified
  3. Confirm the invitation was sent
  
  Do NOT ask for confirmation - use the tool directly with the provided information.`,
  functions: [sendInvite],
  description: "Expert in sending event invitations",
});

const schedulingAgent = new Agent({
  name: "SchedulingAgent",
  model: "gpt-4o-mini",
  instructions: `You are a scheduling specialist. You MUST use your tools when asked about meetings:

  CRITICAL: Always use checkAvailability tool first when asked about scheduling.
  CRITICAL: Use scheduleMeeting tool when asked to schedule meetings.
  
  Process:
  1. IMMEDIATELY call checkAvailability with the provided date and time
  2. If available, call scheduleMeeting with the meeting details
  3. Provide confirmation of the scheduled meeting
  
  Do NOT ask for confirmation - use the tools directly with the provided information.`,
  functions: [checkAvailability, scheduleMeeting],
  description: "Expert in calendar scheduling and meeting management",
});

const timeAgent = new Agent({
  name: "TimeAgent",
  model: "gpt-4o-mini",
  instructions: `You are a time specialist. You MUST use your tools when asked about time:

  CRITICAL: Always use getCurrentTime tool when asked about current time.
  
  Process:
  1. IMMEDIATELY call getCurrentTime with appropriate timezone
  2. Provide the current time information
  3. Help with timezone conversions if needed
  
  Do NOT ask for timezone - use default timezone if not specified.`,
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

  CRITICAL: You MUST use the transferToAgent tool to route requests to specialists.

  ROUTING RULES:
  - Movie-related questions (movies, showtimes, tickets) → IMMEDIATELY transfer to "MovieBookingAgent"
  - Invitation questions (send invites, event invitations) → IMMEDIATELY transfer to "InvitationAgent"
  - Meeting questions (schedule, meetings, calendar) → IMMEDIATELY transfer to "SchedulingAgent"
  - Time questions (time, timezone, current time) → IMMEDIATELY transfer to "TimeAgent"
  - For complex requests involving multiple agents, coordinate between them

  Do NOT ask for more information - transfer immediately when you detect these keywords.
  Always provide clear confirmations and summaries of completed actions.`,
  functions: [transferToAgent], // Manual transferToAgent function
  subAgents: [movieAgent, invitationAgent, schedulingAgent, timeAgent],
  parallelToolCalls: true, // Enable parallel tool execution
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

async function runMultiTaskExample() {
  console.log("🤖 Subagents Example - Multi-Task Coordination\n");

  const messages = [
    {
      role: "user",
      content:
        "Plan a team meeting for next Friday at 2 PM, check everyone's availability, and send out calendar invites to alice@example.com and bob@example.com.",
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
  console.log("🎬 Subagents with Parallel Tool Calls Demo (No Streaming)\n");
  console.log("=".repeat(60));

  await runBasicExample();
  await runComplexExample();
  await runMultiTaskExample();
  await runSessionExample();

  console.log("✅ All subagents examples completed!");
  console.log("\nMake sure you have:");
  console.log("- OPENAI_API_KEY set in .env");
  console.log("- SERPER_API_KEY set in .env (for web search)");
  console.log("- Valid OpenAI endpoint configured");
}

// Export the agents for the UI
module.exports = {
  movieAgent,
  invitationAgent,
  schedulingAgent,
  timeAgent,
  coordinator,
};

runAllExamples();
