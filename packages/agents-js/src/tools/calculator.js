const { Result } = require("../types");

function calculate({ expression }) {
  /**
   * @param {string} expression - Mathematical expression to evaluate
   * @description Safely evaluate mathematical expressions
   */
  try {
    const sanitized = expression.replace(/[^0-9+\-*/().\s]/g, "");
    
    if (sanitized !== expression) {
      return new Result({
        value: "Error: Invalid characters in expression. Only numbers and operators (+, -, *, /, parentheses) are allowed.",
      });
    }

    const result = Function(`"use strict"; return (${sanitized})`)();
    
    return new Result({
      value: `${expression} = ${result}`,
    });
  } catch (error) {
    return new Result({
      value: `Error evaluating expression: ${error.message}`,
    });
  }
}

function add({ a, b }) {
  /**
   * @param {number} a - First number
   * @param {number} b - Second number
   * @description Add two numbers
   */
  return new Result({ value: `${a + b}` });
}

function subtract({ a, b }) {
  /**
   * @param {number} a - First number
   * @param {number} b - Second number
   * @description Subtract b from a
   */
  return new Result({ value: `${a - b}` });
}

function multiply({ a, b }) {
  /**
   * @param {number} a - First number
   * @param {number} b - Second number
   * @description Multiply two numbers
   */
  return new Result({ value: `${a * b}` });
}

function divide({ a, b }) {
  /**
   * @param {number} a - First number (numerator)
   * @param {number} b - Second number (denominator)
   * @description Divide a by b
   */
  if (b === 0) {
    return new Result({ value: "Error: Division by zero" });
  }
  return new Result({ value: `${a / b}` });
}

module.exports = { calculate, add, subtract, multiply, divide };

