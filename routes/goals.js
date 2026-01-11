const express = require('express');
const router = express.Router();
const Goal = require('../models/Goal');
const Task = require('../models/Task');
const authMiddleware = require('../middleware/auth');
const gorkService = require('../services/gorkService');

// @route   POST /api/goals
// @desc    Create a new goal and generate tasks using LLM
// @access  Private
router.post('/', authMiddleware, async (req, res) => {
  try {
    const { goalText, targetDeadline } = req.body;

    console.log('=== CREATE GOAL REQUEST ===');
    console.log('Goal text:', goalText);
    console.log('Target deadline:', targetDeadline);
    console.log('User ID:', req.userId);

    // Validate input
    if (!goalText) {
      return res.status(400).json({
        success: false,
        message: 'Goal text is required',
      });
    }

    // Create goal
    const goal = new Goal({
      userId: req.userId,
      goalText,
      targetDeadline: targetDeadline || null,
    });

    console.log('Saving goal to database...');
    await goal.save();
    console.log('Goal saved successfully:', goal._id);

    // Generate tasks using Gork API
    try {
      console.log('Calling Gork API to generate tasks...');
      const generatedTasks = await gorkService.generateTasksFromGoal(
        goalText,
        targetDeadline
      );

      console.log('Gork API returned', generatedTasks.length, 'tasks');

      // Save generated tasks to database
      const taskDocuments = generatedTasks.map(task => ({
        goalId: goal._id,
        userId: req.userId,
        taskName: task.taskName,
        estimatedDuration: task.estimatedDuration,
        durationUnit: task.durationUnit,
        suggestedDeadline: task.suggestedDeadline,
        dependencies: task.dependencies,
        teamMember: task.teamMember,
        priority: task.priority || 'medium',
        subtasks: Array.isArray(task.subtasks) ? task.subtasks : [],
        order: task.order,
      }));

      console.log('Saving', taskDocuments.length, 'tasks to database...');
      const savedTasks = await Task.insertMany(taskDocuments);
      console.log('Tasks saved successfully');

      res.status(201).json({
        success: true,
        message: 'Goal created and tasks generated successfully',
        data: {
          goal,
          tasks: savedTasks,
        },
      });
    } catch (llmError) {
      // If LLM fails, still return the goal but with error message
      console.error('=== LLM GENERATION ERROR ===');
      console.error('Error message:', llmError.message);
      console.error('Error stack:', llmError.stack);
      console.error('Full error:', llmError);
      res.status(201).json({
        success: true,
        message: 'Goal created but task generation failed',
        data: {
          goal,
          tasks: [],
        },
        error: llmError.message,
      });
    }
  } catch (error) {
    console.error('Create goal error:', error);
    res.status(500).json({
      success: false,
      message: 'Error creating goal',
      error: error.message,
    });
  }
});

// @route   GET /api/goals
// @desc    Get all goals for the authenticated user
// @access  Private
router.get('/', authMiddleware, async (req, res) => {
  try {
    const { status } = req.query;
    
    const filter = { userId: req.userId };
    if (status) {
      filter.status = status;
    }

    const goals = await Goal.find(filter).sort({ createdAt: -1 });

    res.json({
      success: true,
      data: {
        goals,
      },
    });
  } catch (error) {
    console.error('Get goals error:', error);
    res.status(500).json({
      success: false,
      message: 'Error fetching goals',
      error: error.message,
    });
  }
});

// @route   GET /api/goals/:id
// @desc    Get a specific goal with its tasks
// @access  Private
router.get('/:id', authMiddleware, async (req, res) => {
  try {
    const goal = await Goal.findOne({
      _id: req.params.id,
      userId: req.userId,
    });

    if (!goal) {
      return res.status(404).json({
        success: false,
        message: 'Goal not found',
      });
    }

    const tasks = await Task.find({ goalId: goal._id }).sort({ order: 1 });

    res.json({
      success: true,
      data: {
        goal,
        tasks,
      },
    });
  } catch (error) {
    console.error('Get goal error:', error);
    res.status(500).json({
      success: false,
      message: 'Error fetching goal',
      error: error.message,
    });
  }
});

// @route   PUT /api/goals/:id
// @desc    Update a goal
// @access  Private
router.put('/:id', authMiddleware, async (req, res) => {
  try {
    const { goalText, targetDeadline, status } = req.body;

    const goal = await Goal.findOne({
      _id: req.params.id,
      userId: req.userId,
    });

    if (!goal) {
      return res.status(404).json({
        success: false,
        message: 'Goal not found',
      });
    }

    // Update fields
    if (goalText) goal.goalText = goalText;
    if (targetDeadline !== undefined) goal.targetDeadline = targetDeadline;
    if (status) goal.status = status;

    await goal.save();

    res.json({
      success: true,
      message: 'Goal updated successfully',
      data: {
        goal,
      },
    });
  } catch (error) {
    console.error('Update goal error:', error);
    res.status(500).json({
      success: false,
      message: 'Error updating goal',
      error: error.message,
    });
  }
});

// @route   DELETE /api/goals/:id
// @desc    Delete a goal and its tasks
// @access  Private
router.delete('/:id', authMiddleware, async (req, res) => {
  try {
    const goal = await Goal.findOne({
      _id: req.params.id,
      userId: req.userId,
    });

    if (!goal) {
      return res.status(404).json({
        success: false,
        message: 'Goal not found',
      });
    }

    // Delete all associated tasks
    await Task.deleteMany({ goalId: goal._id });

    // Delete goal
    await Goal.deleteOne({ _id: goal._id });

    res.json({
      success: true,
      message: 'Goal and associated tasks deleted successfully',
    });
  } catch (error) {
    console.error('Delete goal error:', error);
    res.status(500).json({
      success: false,
      message: 'Error deleting goal',
      error: error.message,
    });
  }
});

module.exports = router;
