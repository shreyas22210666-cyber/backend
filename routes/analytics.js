const express = require('express');
const router = express.Router();
const Task = require('../models/Task');
const Goal = require('../models/Goal');
const authMiddleware = require('../middleware/auth');

// @route   GET /api/analytics/stats
// @desc    Get dashboard statistics
// @access  Private
router.get('/stats', authMiddleware, async (req, res) => {
  try {
    const userId = req.userId;
    
    // Get total goals
    const totalGoals = await Goal.countDocuments({ userId });
    
    // Get total tasks
    const totalTasks = await Task.countDocuments({ userId });
    
    // Get completed tasks
    const completedTasks = await Task.countDocuments({ 
      userId, 
      status: 'completed' 
    });
    
    // Get pending tasks
    const pendingTasks = await Task.countDocuments({ 
      userId, 
      status: 'pending' 
    });
    
    // Get in-progress tasks
    const inProgressTasks = await Task.countDocuments({ 
      userId, 
      status: 'in-progress' 
    });
    
    // Get bug tasks
    const bugTasks = await Task.countDocuments({ 
      userId, 
      status: 'bug' 
    });
    
    // Get tasks by priority
    const highPriorityTasks = await Task.countDocuments({ 
      userId, 
      priority: 'high' 
    });
    
    const mediumPriorityTasks = await Task.countDocuments({ 
      userId, 
      priority: 'medium' 
    });
    
    const lowPriorityTasks = await Task.countDocuments({ 
      userId, 
      priority: 'low' 
    });
    
    // Get recently completed tasks (last 7 days)
    const oneWeekAgo = new Date();
    oneWeekAgo.setDate(oneWeekAgo.getDate() - 7);
    
    const recentCompletedTasks = await Task.find({ 
      userId, 
      status: 'completed',
      completedAt: { $gte: oneWeekAgo }
    }).sort({ completedAt: -1 }).limit(5);
    
    // Get upcoming deadlines (next 7 days)
    const oneWeekFromNow = new Date();
    oneWeekFromNow.setDate(oneWeekFromNow.getDate() + 7);
    
    const upcomingDeadlines = await Task.find({ 
      userId, 
      deadline: { 
        $gte: new Date(),
        $lte: oneWeekFromNow 
      },
      status: { $ne: 'completed' }
    }).sort({ deadline: 1 }).limit(5);
    
    // Calculate completion rate
    const completionRate = totalTasks > 0 
      ? Math.round((completedTasks / totalTasks) * 100) 
      : 0;
    
    res.json({
      success: true,
      data: {
        overview: {
          totalGoals,
          totalTasks,
          completedTasks,
          pendingTasks,
          inProgressTasks,
          bugTasks,
          completionRate
        },
        priorities: {
          high: highPriorityTasks,
          medium: mediumPriorityTasks,
          low: lowPriorityTasks
        },
        recentActivity: recentCompletedTasks.map(task => ({
          id: task._id,
          taskName: task.taskName,
          completedAt: task.completedAt,
          goalId: task.goalId
        })),
        upcomingDeadlines: upcomingDeadlines.map(task => ({
          id: task._id,
          taskName: task.taskName,
          deadline: task.deadline,
          goalId: task.goalId
        }))
      }
    });
  } catch (error) {
    console.error('Analytics error:', error);
    res.status(500).json({
      success: false,
      message: 'Error fetching analytics',
      error: error.message
    });
  }
});

module.exports = router;