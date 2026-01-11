const mongoose = require('mongoose');

const goalSchema = new mongoose.Schema({
  userId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true,
  },
  goalText: {
    type: String,
    required: [true, 'Goal text is required'],
    trim: true,
  },
  targetDeadline: {
    type: Date,
  },
  status: {
    type: String,
    enum: ['active', 'completed', 'archived'],
    default: 'active',
  },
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
goalSchema.pre('save', function() {
  this.updatedAt = Date.now();
});

module.exports = mongoose.model('Goal', goalSchema);
