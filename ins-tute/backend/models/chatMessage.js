const mongoose = require('mongoose');

const chatMessageSchema = new mongoose.Schema({
    sessionId: {
        type: String,
        required: true,
        index: true,
        trim: true,
        maxlength: 100
    },
    sender: {
        type: String,
        required: true,
        trim: true,
        maxlength: 100
    },
    text: {
        type: String,
        required: true,
        trim: true,
        maxlength: 2000
    },
    time: {
        type: String,
        required: true,
        trim: true
    },
    createdAt: {
        type: Date,
        default: Date.now
    }
});

module.exports = mongoose.model('ChatMessage', chatMessageSchema);
