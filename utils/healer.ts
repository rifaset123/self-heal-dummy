import axios from "axios";
import * as fs from "fs";

interface HealInput {
  errorMessage: string;
  testCode: string;
  domSnapshot: string;
  testIntent: string;
}
// testing

export default class Healer {
  static async heal(input: HealInput): Promise<string> {
    const prompt = this.buildPrompt(input);

    const response = await axios.post(
      "https://api.anthropic.com/v1/messages",
      {
        model: "claude-3-sonnet-20240229",
        max_tokens: 800,
        messages: [
          {
            role: "user",
            content: prompt,
          },
        ],
      },
      {
        headers: {
          "Content-Type": "application/json",
          "x-api-key": process.env.CLAUDE_API_KEY,
          "anthropic-version": "2023-06-01",
        },
      }
    );

    return response.data.content[0].text;
  }

  private static buildPrompt(input: HealInput): string {
    return `
You are an expert QA Automation Engineer specializing in Playwright TypeScript.

The following test failed.

Test Intent:
${input.testIntent}

Error Message:
${input.errorMessage}

Test Code:
${input.testCode}

DOM Snapshot:
${input.domSnapshot}

Task:
1. Identify why the test failed.
2. If locator is broken, suggest a robust alternative.
3. Return ONLY the corrected Playwright TypeScript code snippet.
`;
  }
}