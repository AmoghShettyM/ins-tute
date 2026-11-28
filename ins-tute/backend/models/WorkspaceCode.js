const mongoose = require('mongoose');

const workspaceCodeSchema = new mongoose.Schema({
    sessionId: {
        type: String,
        required: true,
        unique: true,
        index: true,
        trim: true,
        maxlength: 100
    },
    code: {
        type: String,
        default: '',
        maxlength: 50000
    },
    language: {
        type: String,
        default: 'c',
        trim: true,
        maxlength: 30
    },
    updatedAt: {
        type: Date,
        default: Date.now
    }
});

module.exports = mongoose.model('WorkspaceCode', workspaceCodeSchema);
