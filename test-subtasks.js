const GorkService = require('./services/gorkService');

async function testSubtaskGeneration() {
  console.log('Testing subtask generation with LLM...');
  
  const testGoal = "Create a user authentication system with login, signup, and password reset features";
  
  try {
    const tasks = await GorkService.generateTasksFromGoal(testGoal);
    console.log('Generated tasks:');
    console.log(JSON.stringify(tasks, null, 2));
  } catch (error) {
    console.error('Error generating tasks:', error.message);
  }
}

testSubtaskGeneration();