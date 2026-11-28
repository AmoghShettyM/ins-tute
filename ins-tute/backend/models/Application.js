const mongoose = require('mongoose');

const applicationSchema = new mongoose.Schema({
    name: {
        type: String,
        required: true,
        trim: true,
        maxlength: 100
    },
    email: {
        type: String,
        required: true,
        lowercase: true,
        trim: true,
        maxlength: 254
    },
    subjects: [{
        type: String,
        trim: true,
        maxlength: 100
    }],
    subject: {
        type: String,
        trim: true,
        maxlength: 100
    },
    score: {
        type: Number,
        required: true,
        min: 0,
        max: 100
    },
    proofFile: {
        type: String
    },
    fileName: {
        type: String,
        trim: true,
        maxlength: 255
    },
    status: {
        type: String,
        enum: ['Pending', 'Approved', 'Rejected', 'Revoked'],
        default: 'Pending'
    }
}, { timestamps: true });

module.exports = mongoose.model('Application', applicationSchema);
