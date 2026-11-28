const mongoose = require('mongoose');
const nodemailer = require('nodemailer');
require('dotenv').config();

async function run() {
    await mongoose.connect(process.env.MONGO_URI || 'mongodb://localhost:27017/ins-tute');
    const Application = require('./models/Application');

    console.log('Testing query for Java:');
    const javaTutors = await Application.find({
        status: { $regex: /^approved$/i },
        $or: [
            { subjects: { $regex: /Java/i } },
            { subject: { $regex: /Java/i } }
        ]
    });
    console.log('Approved tutors for Java:', javaTutors.length);

    console.log('Testing query for Software Engineering:');
    const seTutors = await Application.find({
        status: { $regex: /^approved$/i },
        $or: [
            { subjects: { $regex: /Software Engineering/i } },
            { subject: { $regex: /Software Engineering/i } }
        ]
    });
    console.log('Approved tutors for Software Engineering:', seTutors.map(t => ({ name: t.name, email: t.email, subjects: t.subjects })));

    process.exit(0);
}

run().catch(err => {
    console.error(err);
    process.exit(1);
});

