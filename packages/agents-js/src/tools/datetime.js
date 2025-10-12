const { Result } = require("../types");

function getCurrentTime({ timezone = "UTC" }) {
  /**
   * @param {string} timezone - Timezone (e.g., 'UTC', 'America/New_York')
   * @description Get the current date and time
   */
  try {
    const now = new Date();
    const formatted = now.toLocaleString("en-US", { timeZone: timezone });
    return new Result({
      value: `Current time in ${timezone}: ${formatted}`,
    });
  } catch (error) {
    return new Result({
      value: `Error getting time: ${error.message}`,
    });
  }
}

function getTimestamp() {
  /**
   * @description Get the current Unix timestamp
   */
  return new Result({
    value: `${Date.now()}`,
  });
}

function formatDate({ timestamp, format = "full" }) {
  /**
   * @param {number} timestamp - Unix timestamp in milliseconds
   * @param {string} format - Format type (full, date, time, iso)
   * @description Format a timestamp into a readable date
   */
  try {
    const date = new Date(timestamp);
    let formatted;
    
    switch (format) {
      case "date":
        formatted = date.toLocaleDateString();
        break;
      case "time":
        formatted = date.toLocaleTimeString();
        break;
      case "iso":
        formatted = date.toISOString();
        break;
      default:
        formatted = date.toLocaleString();
    }
    
    return new Result({ value: formatted });
  } catch (error) {
    return new Result({
      value: `Error formatting date: ${error.message}`,
    });
  }
}

module.exports = { getCurrentTime, getTimestamp, formatDate };

