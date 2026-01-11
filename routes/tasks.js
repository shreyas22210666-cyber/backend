const express = require('express');
const router = express.Router();
const Task = require('../models/Task');
const Goal = require('../models/Goal');
const authMiddleware = require('../middleware/auth');
const GorkService = require('../services/gorkService');

// @route   GET /api/tasks
// @desc    Get all tasks for the authenticated user
// @access  Private
router.get('/', authMiddleware, async (req, res) => {
  try {
    const { goalId, isCompleted } = req.query;
    
    const filter = { userId: req.userId };
    if (goalId) {
      filter.goalId = goalId;
    }
    if (isCompleted !== undefined) {
      filter.isCompleted = isCompleted === 'true';
    }

    const tasks = await Task.find(filter)
      .populate('goalId', 'goalText')
      .sort({ order: 1, createdAt: 1 });

    res.json({
      success: true,
      data: {
        tasks,
      },
    });
  } catch (error) {
    console.error('Get tasks error:', error);
    res.status(500).json({
      success: false,
      message: 'Error fetching tasks',
      error: error.message,
    });
  }
});

// @route   GET /api/tasks/:id
// @desc    Get a specific task
// @access  Private
router.get('/:id', authMiddleware, async (req, res) => {
  try {
    const task = await Task.findOne({
      _id: req.params.id,
      userId: req.userId,
    }).populate('goalId', 'goalText');

    if (!task) {
      return res.status(404).json({
        success: false,
        message: 'Task not found',
      });
    }

    res.json({
      success: true,
      data: {
        task,
      },
    });
  } catch (error) {
    console.error('Get task error:', error);
    res.status(500).json({
      success: false,
      message: 'Error fetching task',
      error: error.message,
    });
  }
});

// @route   PUT /api/tasks/:id
// @desc    Update a task
// @access  Private
router.put('/:id', authMiddleware, async (req, res) => {
  try {
    console.log('=== UPDATE TASK REQUEST ===');
    console.log('Task ID:', req.params.id);
    console.log('Update data:', req.body);

    const {
      taskName,
      estimatedDuration,
      durationUnit,
      suggestedDeadline,
      dependencies,
      teamMember,
      assignedTo,
      deadline,
      status,
      priority,
      isCompleted,
      order,
      subtasks, // Add subtasks to update fields
      queryHistory // Add queryHistory to update fields
    } = req.body;

    const task = await Task.findOne({
      _id: req.params.id,
      userId: req.userId,
    });

    if (!task) {
      return res.status(404).json({
        success: false,
        message: 'Task not found',
      });
    }

    // Update fields
    if (taskName !== undefined) task.taskName = taskName;
    if (estimatedDuration !== undefined) task.estimatedDuration = estimatedDuration;
    if (durationUnit !== undefined) task.durationUnit = durationUnit;
    if (suggestedDeadline !== undefined) task.suggestedDeadline = suggestedDeadline;
    if (dependencies !== undefined) task.dependencies = dependencies;
    if (teamMember !== undefined) task.teamMember = teamMember;
    if (assignedTo !== undefined) task.assignedTo = assignedTo;
    if (deadline !== undefined) task.deadline = deadline;
    if (priority !== undefined) task.priority = priority;
    if (status !== undefined) {
      task.status = status;
      // Auto-update isCompleted based on status
      task.isCompleted = status === 'completed';
      if (status === 'completed' && !task.completedAt) {
        task.completedAt = new Date();
      } else if (status !== 'completed') {
        task.completedAt = null;
      }
    }
    if (isCompleted !== undefined) {
      task.isCompleted = isCompleted;
      if (isCompleted && !task.completedAt) {
        task.completedAt = new Date();
      } else if (!isCompleted) {
        task.completedAt = null;
      }
    }
    if (order !== undefined) task.order = order;
    // Add subtasks if provided
    if (subtasks !== undefined) task.subtasks = subtasks;
    // Add query history if provided
    if (queryHistory !== undefined) task.queryHistory = queryHistory;

    await task.save();
    console.log('Task updated successfully:', task._id);

    res.json({
      success: true,
      message: 'Task updated successfully',
      data: {
        task,
      },
    });
  } catch (error) {
    console.error('Update task error:', error);
    res.status(500).json({
      success: false,
      message: 'Error updating task',
      error: error.message,
    });
  }
});

// @route   DELETE /api/tasks/:id
// @desc    Delete a task
// @access  Private
router.delete('/:id', authMiddleware, async (req, res) => {
  try {
    const task = await Task.findOne({
      _id: req.params.id,
      userId: req.userId,
    });

    if (!task) {
      return res.status(404).json({
        success: false,
        message: 'Task not found',
      });
    }

    await Task.deleteOne({ _id: task._id });

    res.json({
      success: true,
      message: 'Task deleted successfully',
    });
  } catch (error) {
    console.error('Delete task error:', error);
    res.status(500).json({
      success: false,
      message: 'Error deleting task',
      error: error.message,
    });
  }
});

// @route   POST /api/tasks/bulk-update
// @desc    Bulk update tasks (for reordering, etc.)
// @access  Private
router.post('/bulk-update', authMiddleware, async (req, res) => {
  try {
    const { tasks } = req.body;

    if (!Array.isArray(tasks)) {
      return res.status(400).json({
        success: false,
        message: 'Tasks must be an array',
      });
    }

    // Update each task
    const updatePromises = tasks.map(async (taskUpdate) => {
      const task = await Task.findOne({
        _id: taskUpdate.id,
        userId: req.userId,
      });

      if (task) {
        Object.keys(taskUpdate).forEach(key => {
          if (key !== 'id' && taskUpdate[key] !== undefined) {
            task[key] = taskUpdate[key];
          }
        });
        await task.save();
        return task;
      }
      return null;
    });

    const updatedTasks = await Promise.all(updatePromises);

    res.json({
      success: true,
      message: 'Tasks updated successfully',
      data: {
        tasks: updatedTasks.filter(t => t !== null),
      },
    });
  } catch (error) {
    console.error('Bulk update tasks error:', error);
    res.status(500).json({
      success: false,
      message: 'Error updating tasks',
      error: error.message,
    });
  }
});

// @route   POST /api/tasks/:id/query
// @desc    Submit a query about a task and get AI response
// @access  Private
router.post('/:id/query', authMiddleware, async (req, res) => {
  try {
    const { question } = req.body;
    
    // Get the task
    const task = await Task.findOne({
      _id: req.params.id,
      userId: req.userId,
    }).populate('goalId', 'goalText');

    if (!task) {
      return res.status(404).json({
        success: false,
        message: 'Task not found',
      });
    }

    // Get the goal for context
    const goal = task.goalId;
    
    // Get response from Gork service using the dedicated method
    const responseContent = await GorkService.processTaskQuery(task, goal, question);

    // Add to query history
    task.queryHistory.push({
      question,
      response: responseContent
    });
    
    await task.save();

    res.json({
      success: true,
      message: 'Query processed successfully',
      data: {
        task,
        response: responseContent
      },
    });
  } catch (error) {
    console.error('Task query error:', error);
    res.status(500).json({
      success: false,
      message: 'Error processing query',
      error: error.message,
    });
  }
});

module.exports = router;