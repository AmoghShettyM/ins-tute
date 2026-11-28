const mongoose = require('mongoose');

const otpSchema = new mongoose.Schema({
    email: {
        type: String,
        required: true,
        lowercase: true,
        trim: true,
        unique: true
    },
    otp: {
        type: String,
        required: true
    },
    attempts: {
        type: Number,
        default: 1
    },
    failedAttempts: {
        type: Number,
        default: 0
    },
    lastSentAt: {
        type: Date,
        default: Date.now
    },
    createdAt: {
        type: Date,
        default: Date.now,
        expires: 900 // 15-minute TTL index
    }
});

module.exports = mongoose.model('Otp', otpSchema);
