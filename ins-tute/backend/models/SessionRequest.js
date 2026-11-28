const mongoose = require('mongoose');

const sessionRequestSchema = new mongoose.Schema({
    subject: {
        type: String,
        required: true,
        trim: true,
        maxlength: 100
    },
    description: {
        type: String,
        required: true,
        trim: true,
        maxlength: 2000
    },
    studentName: {
        type: String,
        required: true,
        trim: true,
        maxlength: 100
    },
    studentEmail: {
        type: String,
        required: true,
        lowercase: true,
        trim: true,
        maxlength: 254
    },
    status: {
        type: String,
        enum: ['Pending', 'Open', 'Accepted', 'Completed', 'Cancelled'],
        default: 'Pending'
    },
    tutorName: {
        type: String,
        trim: true,
        default: '',
        maxlength: 100
    },
    tutorEmail: {
        type: String,
        lowercase: true,
        trim: true,
        default: '',
        maxlength: 254
    },
    acceptedAt: {
        type: String,
        default: ''
    },
    createdAt: {
        type: String
    }
}, { timestamps: true });

module.exports = mongoose.model('SessionRequest', sessionRequestSchema);
