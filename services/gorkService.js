const Groq = require("groq-sdk");

class GorkService {
  constructor() {
    // 1. Implementation from Code 1: Check for GROK_API_KEY
    if (!process.env.GROK_API_KEY) {
      throw new Error("GROK_API_KEY environment variable is required. Please use GROK_API_KEY.");
    }

    // 2. Implementation from Code 1: Initialize Groq SDK
    this.groq = new Groq({ apiKey: process.env.GROK_API_KEY });
  }

  // 3. Helper from Code 1: Add sleep utility for retries
  sleep(ms) {
    return new Promise((resolve) => setTimeout(resolve, ms));
  }

  /**
   * Helper function that builds the prompt based on Code 2's specific requirements.
   */
  buildPrompt(goalText, targetDeadline = null) {
    // Corrected to use ISO date format (YYYY-MM-DD) for consistency and clarity with the LLM
    const deadlineInfo = targetDeadline
      ? `The goal should be completed by ${new Date(targetDeadline).toISOString().split('T')[0]}.`
      : '';

    return `Analyze the following high-level goal: "${goalText}". ${deadlineInfo}

1. Task Breakdown & Completeness Logic: Break this goal down into a comprehensive, exhaustive list of independent, actionable tasks. Ensure the collective completion of all generated tasks logically leads to the achievement of the overall goal (Task Completeness).

2. Timeline Logic: Assign a realistic estimated duration (in hours or days) and a suggested deadline for each task, considering the overall goal timeline.

3. Dependency Logic (Critical Path): Determine the dependencies between these tasks. Explicitly state which tasks are independent (can start immediately) and which tasks depend on the completion of others. The dependencies must form a logical flow for the project execution. Use the exact task name for dependencies.

4. Team Member Assignment: Suggest a suitable general role or team member for each task (e.g., 'Backend Engineer', 'UX Designer', 'Marketing').

5. Priority Assignment: Assign a priority level (low, medium, high) to each task based on its importance and urgency.

6. Subtask Generation: For complex tasks, break them down into 2-3 smaller subtasks that can be completed independently.

Return the output as a clean JSON array of task objects with the following structure:
[
  {
    "taskName": "string - Clear, actionable task name",
    "estimatedDuration": number - Duration value,
    "durationUnit": "hours" or "days",
    "suggestedDeadline": "YYYY-MM-DD" - ISO date format,
    "dependencies": ["array of exact task names this task depends on"],
    "teamMember": "string - Role or team member name",
    "priority": "low" or "medium" or "high",
    "subtasks": [
      {
        "subtaskName": "string - Clear, actionable subtask name",
        "estimatedDuration": number,
        "durationUnit": "hours" or "days"
      }
    ]
  }
]

IMPORTANT: Return ONLY the JSON array, no additional text or explanation.`;
  }

  /**
   * Generate tasks from a goal using Groq API, now with retry logic from Code 1.
   */
  async generateTasksFromGoal(goalText, targetDeadline = null) {
    const prompt = this.buildPrompt(goalText, targetDeadline);
    // 4. Implementation from Code 1: Retry loop configuration
    const maxRetries = 3;
    const retryDelays = [1000, 2000, 4000];
    let lastError = null;

    for (let attempt = 0; attempt < maxRetries; attempt++) {
      try {
        // 5. Implementation from Code 1: Use Groq SDK to make the request
        const response = await this.groq.chat.completions.create({
          // Use model from Code 1
          model: "openai/gpt-oss-20b",
          messages: [
            { role: 'system', content: 'You are an expert project manager and task planner. You break down complex goals into detailed, actionable tasks with accurate dependencies and timelines. Always respond with valid JSON only.' },
            { role: 'user', content: prompt }
          ],
          // Retain temperature and max_tokens from Code 2 request parameters
          temperature: 0.7,
          max_tokens: 8000,
        });

        // Extract the response content from the SDK response structure
        const content = response.choices?.[0]?.message?.content;
        if (!content) throw new Error("No content in Groq response");
        
        // Retain Code 2 core functionality
        let tasks = this.parseTasksFromResponse(content);
        tasks = this.validateAndProcessTasks(tasks);
        
        return tasks;
      } catch (error) {
        lastError = error;
        console.warn(`Attempt ${attempt + 1} failed: ${error.message}`);

        // Retry logic
        if (attempt < maxRetries - 1) await this.sleep(retryDelays[attempt]);
        else throw new Error(`Failed to generate tasks: ${lastError.message}`);
      }
    }
  }

  /**
   * Parse tasks from LLM response (retained from Code 2)
   */
  parseTasksFromResponse(content) {
    try {
      // First try to extract JSON from markdown code blocks
      const jsonMatch = content.match(/```(?:json)?\s*([\s\S]*?)```/);
      let jsonString = jsonMatch ? jsonMatch[1] : content;
      
      // Clean up the JSON string
      jsonString = jsonString.trim();
      
      // If we have a truncated response, try to fix it
      if (jsonString.endsWith(',')) {
        jsonString = jsonString.slice(0, -1) + ']';
      } else if (jsonString.endsWith(':') || jsonString.endsWith('{')) {
        // Very incomplete response, return empty array
        console.warn('Very incomplete JSON response, returning empty array');
        return [];
      }
      
      const tasks = JSON.parse(jsonString);
      
      if (!Array.isArray(tasks)) {
        throw new Error('Response is not an array');
      }
      
      return tasks;
    } catch (error) {
      console.error('JSON parsing error:', error);
      console.error('Content received (first 1000 chars):', content.substring(0, 1000));
      console.error('Full content length:', content.length);
      throw new Error('Failed to parse tasks from LLM response');
    }
  }

  /**
   * Validate and process tasks (retained from Code 2)
   */
  validateAndProcessTasks(tasks) {
    return tasks.map((task, index) => {
      // Ensure required fields
      if (!task.taskName) {
        throw new Error(`Task at index ${index} is missing taskName`);
      }
      
      // Set defaults for missing fields (retained metadata and default values)
      const processedTask = {
        taskName: task.taskName,
        estimatedDuration: task.estimatedDuration || 8,
        durationUnit: task.durationUnit || 'hours',
        suggestedDeadline: task.suggestedDeadline || this.calculateDefaultDeadline(index),
        dependencies: Array.isArray(task.dependencies) ? task.dependencies : [],
        teamMember: task.teamMember || 'Team Member',
        priority: task.priority || 'medium',
        subtasks: Array.isArray(task.subtasks) ? task.subtasks : [],
        order: index,
      };
      
      return processedTask;
    });
  }

  /**
   * Calculate a default deadline for a task (retained from Code 2)
   */
  calculateDefaultDeadline(index) {
    const date = new Date();
    date.setDate(date.getDate() + index + 1);
    return date.toISOString().split('T')[0];
  }
  
  /**
   * Process a query about a specific task
   */
async processTaskQuery(task, goal, question) {
  // Build a prompt for the Groq service with task and goal context
  const prompt = `You are an expert project manager and task planner. 
The user has a task named "${task.taskName}" which is part of the larger goal: "${goal.goalText}".

Task details:
- Estimated Duration: ${task.estimatedDuration} ${task.durationUnit}
- Priority: ${task.priority}
- Team Member: ${task.teamMember || 'Not assigned'}
- Status: ${task.status}
${task.dependencies && task.dependencies.length > 0 
  ? `- Dependencies: ${task.dependencies.join(', ')}` 
  : ''}

The user's question about this task is: "${question}"

Please provide a helpful, detailed response to assist the user with their task.
If the question is about breaking down the task into subtasks, please provide a JSON array of subtasks in this EXACT format:
[
  {
    "subtaskName": "Clear, actionable subtask name",
    "estimatedDuration": 2,
    "durationUnit": "hours"
  }
]

IMPORTANT:
1. If providing subtasks, ONLY return the JSON array (no extra text or markdown)
2. Make sure each subtask has realistic durations
3. Ensure subtask names are specific and actionable`;

  try {
    const grokResponse = await this.groq.chat.completions.create({
      model: "openai/gpt-oss-20b",
      messages: [
        {
          role: "system",
          content: "You are an expert project manager and task planner. Always follow the exact format when requested."
        },
        {
          role: "user",
          content: prompt
        }
      ],
      temperature: 0.7,
      max_tokens: 2000
    });

    return grokResponse.choices?.[0]?.message?.content || "No response from AI";
  } catch (error) {
    console.error("Groq API error:", error);
    throw new Error("Error processing query with AI");
  }
}
}

module.exports = new GorkService();
