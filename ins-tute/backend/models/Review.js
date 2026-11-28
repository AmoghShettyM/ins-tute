const mongoose = require('mongoose');

const reviewSchema = new mongoose.Schema({
    sessionId: {
        type: String,
        required: true,
        unique: true,
        trim: true,
        maxlength: 100
    },
    tutorEmail: {
        type: String,
        required: true,
        lowercase: true,
        trim: true,
        maxlength: 254
    },
    studentEmail: {
        type: String,
        required: true,
        lowercase: true,
        trim: true,
        maxlength: 254
    },
    rating: {
        type: Number,
        required: true,
        min: 1,
        max: 5
    },
    comment: {
        type: String,
        trim: true,
        default: '',
        maxlength: 1000
    },
    createdAt: {
        type: Date,
        default: Date.now
    }
});

module.exports = mongoose.model('Review', reviewSchema);
