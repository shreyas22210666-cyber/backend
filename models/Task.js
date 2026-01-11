const mongoose = require('mongoose');

const taskSchema = new mongoose.Schema({
  goalId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Goal',
    required: true,
  },
  userId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true,
  },
  taskName: {
    type: String,
    required: [true, 'Task name is required'],
    trim: true,
  },
  estimatedDuration: {
    type: Number, // Duration in hours
    required: true,
  },
  durationUnit: {
    type: String,
    enum: ['hours', 'days'],
    default: 'hours',
  },
  suggestedDeadline: {
    type: Date,
    required: true,
  },
  dependencies: [{
    type: String, // Task names or IDs that this task depends on
  }],
  teamMember: {
    type: String,
    trim: true,
  },
  assignedTo: {
    type: String,
    trim: true,
  },
  deadline: {
    type: Date,
  },
  status: {
    type: String,
    enum: ['pending', 'in-progress', 'completed', 'bug'],
    default: 'pending',
  },
  priority: {
    type: String,
    enum: ['low', 'medium', 'high'],
    default: 'medium',
  },
  isCompleted: {
    type: Boolean,
    default: false,
  },
  completedAt: {
    type: Date,
  },
  order: {
    type: Number,
    default: 0,
  },
  // Add subtasks field
  subtasks: [{
    subtaskName: {
      type: String,
      required: true
    },
    estimatedDuration: {
      type: Number,
      required: true
    },
    durationUnit: {
      type: String,
      enum: ['hours', 'days'],
      default: 'hours'
    }
  }],
  // New field for storing query history
  queryHistory: [{
    question: String,
    response: String,
    createdAt: {
      type: Date,
      default: Date.now
    }
  }],
  createdAt: {
    type: Date,
    default: Date.now,
  },
  updatedAt: {
    type: Date,
    default: Date.now,
  },
});

// Update the updatedAt timestamp before saving
taskSchema.pre('save', function() {
  this.updatedAt = Date.now();
  
  // Set completedAt when task is marked as completed
  if (this.isCompleted && !this.completedAt) {
    this.completedAt = Date.now();
  }
});

// Index for efficient queries
taskSchema.index({ goalId: 1, userId: 1 });
taskSchema.index({ userId: 1 });

module.exports = mongoose.model('Task', taskSchema);