const express = require('express');
const mongoose = require('mongoose');
const cors = require('cors');
const http = require('http');
const { Server } = require('socket.io');
const nodemailer = require('nodemailer');
const rateLimit = require('express-rate-limit');
const helmet = require('helmet');
const mongoSanitize = require('express-mongo-sanitize');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const validator = require('validator');
require('dotenv').config();

const Application = require('./models/Application');
const User = require('./models/User');
const WorkspaceCode = require('./models/WorkspaceCode');
const SessionRequest = require('./models/SessionRequest');
const ChatMessage = require('./models/chatMessage');
const Review = require('./models/Review');
const Otp = require('./models/Otp');

const app = express();
app.set('trust proxy', 1);
const server = http.createServer(app);

// Environment & Configuration
const clientUrlEnv = (process.env.CLIENT_URL || '').trim().replace(/\/+$/, '');
const CLIENT_URL = (clientUrlEnv && !clientUrlEnv.includes('your-actual-vercel-url'))
    ? clientUrlEnv
    : 'https://ins-tute.vercel.app';

const rawClientUrls = (process.env.CLIENT_URL || 'http://localhost:3000')
    .split(',')
    .map(url => url.trim().replace(/\/+$/, ''))
    .filter(Boolean);

const allowedOrigins = Array.from(new Set([
    CLIENT_URL,
    ...rawClientUrls,
    'https://ins-tute.vercel.app',
    'http://localhost:3000',
    'http://127.0.0.1:3000'
]));
const JWT_SECRET = process.env.JWT_SECRET || 'ins_tute_secure_jwt_token_auth_secret_key_2026_strint_technologies';
const isProduction = process.env.NODE_ENV === 'production';

const isOriginAllowed = (origin) => {
    if (!origin) return true;
    const normalized = origin.trim().replace(/\/+$/, '');
    if (allowedOrigins.includes(normalized)) return true;
    try {
        const hostname = new URL(origin).hostname;
        if (hostname === 'ins-tute.vercel.app' || hostname.endsWith('.vercel.app')) {
            return true;
        }
    } catch (_) {}
    if (!isProduction && /^http:\/\/localhost:\d+$/.test(normalized)) {
        return true;
    }
    return false;
};

const corsOriginChecker = (origin, callback) => {
    if (isOriginAllowed(origin)) {
        return callback(null, true);
    }
    return callback(new Error(`CORS blocked for origin: ${origin}`));
};

// Strict Mongoose Query Sanitization
mongoose.set('strictQuery', true);

// Socket.io with dynamic CORS
const io = new Server(server, {
    cors: {
        origin: (origin, callback) => {
            if (isOriginAllowed(origin)) {
                return callback(null, true);
            }
            return callback(new Error(`CORS blocked for origin: ${origin}`));
        },
        methods: ["GET", "POST", "PATCH", "DELETE"],
        credentials: true
    }
});

// --- Security Headers & Protection Middleware ---
app.use(helmet({
    contentSecurityPolicy: false, // Prevents breaking inline Monaco Editor web workers & Socket.io
    crossOriginEmbedderPolicy: false
}));

app.use(cors({
    origin: corsOriginChecker,
    credentials: true,
    methods: ['GET', 'POST', 'PATCH', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization', 'X-Requested-With']
}));

// Default body parser limit: 100kb to stop payload DoS attacks
app.use(express.json({ limit: '100kb' }));
app.use(express.urlencoded({ limit: '100kb', extended: true }));

// Prevent NoSQL Injection by sanitizing req.body and req.params (Express 5 compatible)
app.use((req, res, next) => {
    if (req.body && typeof req.body === 'object') {
        mongoSanitize.sanitize(req.body, { replaceWith: '_' });
    }
    if (req.params && typeof req.params === 'object') {
        mongoSanitize.sanitize(req.params, { replaceWith: '_' });
    }
    next();
});

// Connect to Database
mongoose.connect(process.env.MONGO_URI || 'mongodb://localhost:27017/ins-tute')
    .then(() => console.log('MongoDB Connected Successfully'))
    .catch(err => console.error('Database connection error: ', err.message));

// --- Rate Limiters ---
const globalApiLimiter = rateLimit({
    windowMs: 15 * 60 * 1000, // 15 minutes
    max: 100, // 100 requests per 15 min per IP
    message: { error: "Too many requests from this network. Please try again after 15 minutes." },
    standardHeaders: true,
    legacyHeaders: false
});
app.use('/api', globalApiLimiter);

const authLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    max: 10, // Max 10 attempts per 15 min per IP to prevent credential stuffing
    message: { error: "Too many authentication attempts. Please try again after 15 minutes." },
    standardHeaders: true,
    legacyHeaders: false
});

const otpIpLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    max: 30, // Relaxed from 5 to 30 for smoother verification and testing
    message: { error: "Too many OTP requests from this network. Please try again after 15 minutes." },
    standardHeaders: true,
    legacyHeaders: false
});

const codeExecLimiter = rateLimit({
    windowMs: 5 * 60 * 1000, // 5 minutes
    max: 15,
    keyGenerator: (req) => req.user?.id || req.user?.email || req.ip,
    validate: false,
    message: { error: "Code execution rate limit exceeded (maximum 15 executions per 5 minutes)." },
    standardHeaders: true,
    legacyHeaders: false
});

// --- JWT Authentication & RBAC Middleware ---
function generateToken(payload) {
    return jwt.sign(
        {
            id: payload._id ? payload._id.toString() : payload.id,
            email: (payload.email || '').toLowerCase().trim(),
            role: payload.role,
            name: payload.name
        },
        JWT_SECRET,
        { expiresIn: '2h' }
    );
}

function verifyToken(req, res, next) {
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
        return res.status(401).json({ error: 'Unauthorized: Authentication token required.' });
    }
    const token = authHeader.split(' ')[1];
    try {
        const decoded = jwt.verify(token, JWT_SECRET);
        req.user = decoded;
        next();
    } catch (err) {
        return res.status(401).json({ error: 'Unauthorized: Invalid or expired token.' });
    }
}

function requireAdmin(req, res, next) {
    if (!req.user || req.user.role !== 'admin') {
        return res.status(403).json({ error: 'Forbidden: Administrator privileges required.' });
    }
    next();
}

function optionalToken(req, res, next) {
    const authHeader = req.headers.authorization;
    if (authHeader && authHeader.startsWith('Bearer ')) {
        const token = authHeader.split(' ')[1];
        try {
            req.user = jwt.verify(token, JWT_SECRET);
        } catch (e) {}
    }
    next();
}

// --- Email Dispatch Helper (HTTPS Brevo / Resend APIs + SMTP Fallback) ---
// Render free tier blocks outbound SMTP ports (25, 465, 587).
// HTTPS APIs over port 443 (Brevo or Resend) work without port blocking.
async function sendEmailViaHttpsOrSmtp({ to, subject, html, text }) {
    // 1. Try Brevo HTTP API (Port 443 - sends to any email address)
    const brevoApiKey = (process.env.BREVO_API_KEY || '').trim();
    if (brevoApiKey) {
        try {
            console.log(`[Email] Dispatching to ${to} via Brevo HTTPS API...`);
            const senderEmail = (process.env.BREVO_FROM_EMAIL || process.env.EMAIL_USER || 'amoghshettym@gmail.com').trim();
            const senderName = process.env.BREVO_FROM_NAME || 'Ins-Tute by Strint Technologies';
            const brevoPayload = {
                sender: { name: senderName, email: senderEmail },
                to: [{ email: to }],
                subject,
                htmlContent: html
            };
            if (text && text.trim()) {
                brevoPayload.textContent = text.trim();
            }

            const res = await fetch('https://api.brevo.com/v3/smtp/email', {
                method: 'POST',
                headers: {
                    'api-key': brevoApiKey,
                    'Content-Type': 'application/json',
                    'Accept': 'application/json'
                },
                body: JSON.stringify(brevoPayload)
            });
            const data = await res.json();
            if (res.ok) {
                console.log(`[Email] Brevo API dispatched successfully (messageId: ${data.messageId}) to ${to}`);
                return { success: true, provider: 'brevo', messageId: data.messageId };
            }
            console.warn(`[Email] Brevo API error response:`, data);
            throw new Error(data.message || `Brevo dispatch failed (${res.status}): ${JSON.stringify(data)}`);
        } catch (brevoErr) {
            console.error(`[Email] Brevo API request failed:`, brevoErr.message);
            throw brevoErr;
        }
    }

    // 2. Try Resend HTTP API (Port 443)
    const resendApiKey = (process.env.RESEND_API_KEY || '').trim();
    if (resendApiKey) {
        try {
            console.log(`[Email] Dispatching to ${to} via Resend HTTPS API...`);
            const sender = (process.env.RESEND_FROM || 'Ins-Tute <onboarding@resend.dev>').trim();
            const res = await fetch('https://api.resend.com/emails', {
                method: 'POST',
                headers: {
                    'Authorization': `Bearer ${resendApiKey}`,
                    'Content-Type': 'application/json'
                },
                body: JSON.stringify({
                    from: sender,
                    to: [to],
                    subject,
                    html,
                    text: text || ''
                })
            });
            const data = await res.json();
            if (res.ok) {
                console.log(`[Email] Resend API dispatched successfully (id: ${data.id}) to ${to}`);
                return { success: true, provider: 'resend', id: data.id };
            }
            console.warn(`[Email] Resend API error response:`, data);
            throw new Error(data.message || `Resend dispatch failed (${res.status}): ${JSON.stringify(data)}`);
        } catch (resendErr) {
            console.error(`[Email] Resend API request failed:`, resendErr.message);
            throw resendErr;
        }
    }

    // 3. Fallback to Nodemailer SMTP transporter
    const transporter = getTransporter();
    if (transporter) {
        const senderEmail = (process.env.EMAIL_USER || 'amogh@strinttechnologies.com').trim();
        console.log(`[Email] Attempting dispatch to ${to} via SMTP transporter...`);
        const info = await transporter.sendMail({
            from: `"Ins-Tute by Strint Technologies" <${senderEmail}>`,
            to,
            subject,
            html,
            text: text || ''
        });
        console.log(`[Email] SMTP dispatched successfully (messageId: ${info.messageId}) to ${to}`);
        return { success: true, provider: 'smtp', messageId: info.messageId };
    }

    throw new Error('No email service configured. Please set BREVO_API_KEY or RESEND_API_KEY on server.');
}

// --- Nodemailer Transporter Helper ---
function getTransporter() {
    const emailUser = (process.env.EMAIL_USER || '').trim();
    const rawPass = (process.env.EMAIL_PASS || '').trim().replace(/^["']|["']$/g, '');

    if (!emailUser || !rawPass) {
        return null;
    }

    const host = (process.env.EMAIL_HOST || (emailUser.includes('strinttechnologies.com') ? 'mail.strinttechnologies.com' : '')).trim();

    if (host) {
        const port = parseInt(process.env.EMAIL_PORT || '587', 10);
        const secure = port === 465 && process.env.EMAIL_SECURE !== 'false';
        return nodemailer.createTransport({
            host,
            port,
            secure,
            auth: {
                user: emailUser,
                pass: rawPass
            },
            connectionTimeout: 8000,
            greetingTimeout: 8000,
            socketTimeout: 10000,
            tls: { rejectUnauthorized: false }
        });
    }

    return nodemailer.createTransport({
        host: 'smtp.gmail.com',
        port: 587,
        secure: false,
        auth: {
            user: emailUser,
            pass: rawPass.replace(/\s+/g, '')
        },
        connectionTimeout: 8000,
        greetingTimeout: 8000,
        socketTimeout: 10000,
        tls: { rejectUnauthorized: false }
    });
}

function escapeRegex(text) {
    return (text || '').replace(/[-[\]{}()*+?.,\\^$|#\s]/g, '\\$&');
}

// Notify certified teachers, student, and admin via Email when a student requests a session
async function notifySubjectTeachers(subject, studentName, doubtDescription, studentEmail) {
    try {
        const rawSubject = (subject || '').trim();
        const unescapedSubject = rawSubject
            .replace(/&amp;/g, '&')
            .replace(/&lt;/g, '<')
            .replace(/&gt;/g, '>')
            .replace(/&quot;/g, '"')
            .replace(/&#x27;/g, "'")
            .trim();

        console.log(`[Notification] Processing notifications for subject: "${rawSubject}" (unescaped: "${unescapedSubject}")`);

        const safeSubject = escapeRegex(rawSubject);
        const unescapedSafe = escapeRegex(unescapedSubject);
        const subjectRegex = new RegExp(`^(${safeSubject}|${unescapedSafe})$`, 'i');
        const subjectSubstrRegex = new RegExp(`(${safeSubject}|${unescapedSafe})`, 'i');

        // Query approved tutors in Application collection matching this subject
        let approvedTutors = await Application.find({
            status: { $regex: /^approved$/i },
            $or: [
                { subjects: subjectRegex },
                { subjects: subjectSubstrRegex },
                { subjects: rawSubject },
                { subjects: unescapedSubject },
                { subject: subjectRegex },
                { subject: subjectSubstrRegex },
                { subject: rawSubject },
                { subject: unescapedSubject }
            ]
        });

        // Also query User collection for any accounts with role 'tutor'
        const tutorUsers = await User.find({ role: 'tutor' });

        // Build a deduplicated map of recipient tutors (email -> name)
        const recipientTutors = new Map();

        if (approvedTutors && approvedTutors.length > 0) {
            approvedTutors.forEach(t => {
                if (t.email && t.email.trim()) {
                    recipientTutors.set(t.email.toLowerCase().trim(), t.name || 'Tutor');
                }
            });
        }

        // If no specific subject match was found in applications, notify all approved tutors and tutor users
        if (recipientTutors.size === 0) {
            console.log(`[Notification] No specific subject tutors matched. Checking all approved applications and tutor users...`);
            const allApprovedApps = await Application.find({ status: { $regex: /^approved$/i } });
            allApprovedApps.forEach(t => {
                if (t.email && t.email.trim()) {
                    recipientTutors.set(t.email.toLowerCase().trim(), t.name || 'Tutor');
                }
            });
            tutorUsers.forEach(u => {
                if (u.email && u.email.trim() && !recipientTutors.has(u.email.toLowerCase().trim())) {
                    recipientTutors.set(u.email.toLowerCase().trim(), u.name || 'Tutor');
                }
            });
        }

        console.log(`[Notification] Dispatching notifications to ${recipientTutors.size} teacher(s):`, Array.from(recipientTutors.keys()));

        const adminEmail = (process.env.ADMIN_EMAIL || process.env.EMAIL_USER || 'amogh@strinttechnologies.com').trim();
        const displaySubject = unescapedSubject || rawSubject;
        const emailTasks = [];

        // 1. Notify certified teachers
        if (recipientTutors.size > 0) {
            recipientTutors.forEach((tutorName, tutorEmail) => {
                emailTasks.push(sendEmailViaHttpsOrSmtp({
                    to: tutorEmail,
                    subject: `New Student Session Request: [${displaySubject}]`,
                    html: `
                        <div style="font-family: Arial, sans-serif; padding: 24px; color: #2d2f31; line-height: 1.6; max-width: 600px; margin: auto; border: 1px solid #e2e8f0; border-radius: 8px;">
                            <h2 style="color: #5624d0; margin-top: 0;">New Student Doubt / Session Request</h2>
                            <p>Hello <strong>${tutorName || 'Tutor'}</strong>,</p>
                            <p>A new tutoring session has just been requested in a subject you are certified to teach:</p>
                            
                            <div style="background: #f8fafc; border-left: 4px solid #5624d0; padding: 14px 18px; margin: 18px 0; border-radius: 4px;">
                                <p style="margin: 0 0 6px 0;"><strong>Student:</strong> ${studentName || 'Student'}</p>
                                <p style="margin: 0 0 6px 0;"><strong>Subject:</strong> ${displaySubject}</p>
                                <p style="margin: 0;"><strong>Doubt / Issue:</strong> "${doubtDescription || 'No description provided.'}"</p>
                            </div>

                            <p>Log in to your Ins-Tute account to accept this request and launch the live workspace:</p>
                            <table border="0" cellpadding="0" cellspacing="0" style="margin: 20px 0;">
                                <tr>
                                    <td style="padding-right: 12px; padding-bottom: 8px;">
                                        <a href="${CLIENT_URL}/tutor" target="_blank" rel="noopener noreferrer" style="background-color: #5624d0; color: #ffffff !important; padding: 12px 22px; text-decoration: none; border-radius: 6px; font-weight: bold; display: inline-block; font-size: 14px; font-family: Arial, sans-serif;">Open Tutor Feed</a>
                                    </td>
                                    <td style="padding-bottom: 8px;">
                                        <a href="${CLIENT_URL}/tutor-dashboard" target="_blank" rel="noopener noreferrer" style="background-color: #10b981; color: #ffffff !important; padding: 12px 22px; text-decoration: none; border-radius: 6px; font-weight: bold; display: inline-block; font-size: 14px; font-family: Arial, sans-serif;">Tutor Dashboard</a>
                                    </td>
                                </tr>
                            </table>
                            <p style="color: #6a6f73; font-size: 13px;">You earn 50 credits for every session you complete!</p>
                            <hr style="border: none; border-top: 1px solid #d1d7dc; margin: 24px 0 16px 0;" />
                            <p style="color: #94a3b8; font-size: 12px; margin: 0;">Ins-Tute by Strint Technologies • Automated Academic Notification</p>
                            <p style="color: #94a3b8; font-size: 12px; margin: 4px 0 0 0;"><a href="https://strinttechnologies.com/" style="color: #7c3aed; text-decoration: none;">https://strinttechnologies.com/</a> • Support: <a href="mailto:hr@strinttechnologies.com" style="color: #7c3aed; text-decoration: none;">hr@strinttechnologies.com</a></p>
                        </div>
                    `
                }));
            });

            // Admin notification
            const isAdminNotified = recipientTutors.has(adminEmail.toLowerCase());
            if (!isAdminNotified && adminEmail) {
                emailTasks.push(sendEmailViaHttpsOrSmtp({
                    to: adminEmail,
                    subject: `[Admin Notice] New Session Request: [${displaySubject}] by ${studentName || 'Student'}`,
                    html: `
                        <div style="font-family: Arial, sans-serif; padding: 24px; color: #2d2f31; line-height: 1.6; max-width: 600px; margin: auto; border: 1px solid #e2e8f0; border-radius: 8px;">
                            <h2 style="color: #5624d0; margin-top: 0;">New Session Request Created</h2>
                            <p>A new tutoring request has been submitted and dispatched to ${recipientTutors.size} certified tutor(s):</p>
                            <div style="background: #f8fafc; border-left: 4px solid #5624d0; padding: 14px 18px; margin: 18px 0; border-radius: 4px;">
                                <p style="margin: 0 0 6px 0;"><strong>Student:</strong> ${studentName || 'Student'} (${studentEmail || 'N/A'})</p>
                                <p style="margin: 0 0 6px 0;"><strong>Subject:</strong> ${displaySubject}</p>
                                <p style="margin: 0 0 6px 0;"><strong>Doubt:</strong> "${doubtDescription || 'No description provided.'}"</p>
                                <p style="margin: 0;"><strong>Notified Tutors:</strong> ${Array.from(recipientTutors.keys()).join(', ')}</p>
                            </div>
                            <p style="color: #94a3b8; font-size: 12px; margin: 0;">Ins-Tute by Strint Technologies • Admin Monitor</p>
                            <p style="color: #94a3b8; font-size: 12px; margin: 4px 0 0 0;"><a href="https://strinttechnologies.com/" style="color: #7c3aed; text-decoration: none;">https://strinttechnologies.com/</a> • Contact: <a href="mailto:hr@strinttechnologies.com" style="color: #7c3aed; text-decoration: none;">hr@strinttechnologies.com</a></p>
                        </div>
                    `
                }));
            }
        } else {
            console.warn(`[Notification] No approved tutors exist on platform for "${displaySubject}". Notifying admin...`);
            if (adminEmail) {
                emailTasks.push(sendEmailViaHttpsOrSmtp({
                    to: adminEmail,
                    subject: `⚠️ [No Tutors Matched] New Session Request in: [${displaySubject}]`,
                    html: `
                        <div style="font-family: Arial, sans-serif; padding: 24px; color: #2d2f31; line-height: 1.6; max-width: 600px; margin: auto; border: 1px solid #fecaca; border-radius: 8px;">
                            <h2 style="color: #dc2626; margin-top: 0;">No Certified Tutors Available for Subject</h2>
                            <p>A student requested a session, but <strong>no approved tutors</strong> are currently registered for <strong style="color: #5624d0;">${displaySubject}</strong>.</p>
                            
                            <div style="background: #fef2f2; border-left: 4px solid #dc2626; padding: 14px 18px; margin: 18px 0; border-radius: 4px;">
                                <p style="margin: 0 0 6px 0;"><strong>Student:</strong> ${studentName || 'Student'} (${studentEmail || 'N/A'})</p>
                                <p style="margin: 0 0 6px 0;"><strong>Subject:</strong> ${displaySubject}</p>
                                <p style="margin: 0;"><strong>Doubt:</strong> "${doubtDescription || 'No description provided.'}"</p>
                            </div>

                            <p>Please review pending teacher applications in the Admin portal to approve teachers for this subject:</p>
                            <div style="margin: 20px 0;">
                                <a href="${CLIENT_URL}/admin" style="background: #dc2626; color: white; padding: 10px 22px; text-decoration: none; border-radius: 6px; font-weight: bold; display: inline-block;">Open Admin Review</a>
                            </div>
                            <hr style="border: none; border-top: 1px solid #fed7d7; margin: 20px 0 12px 0;" />
                            <p style="color: #94a3b8; font-size: 12px; margin: 0;">Ins-Tute by Strint Technologies • <a href="https://strinttechnologies.com/" style="color: #dc2626; text-decoration: none;">https://strinttechnologies.com/</a> • <a href="mailto:hr@strinttechnologies.com" style="color: #dc2626; text-decoration: none;">hr@strinttechnologies.com</a></p>
                        </div>
                    `
                }));
            }
        }

        if (studentEmail) {
            emailTasks.push(sendEmailViaHttpsOrSmtp({
                to: studentEmail,
                subject: `Session Request Confirmation: [${displaySubject}]`,
                html: `
                    <div style="font-family: Arial, sans-serif; padding: 24px; color: #2d2f31; line-height: 1.6; max-width: 600px; margin: auto; border: 1px solid #e2e8f0; border-radius: 8px;">
                        <h2 style="color: #5624d0; margin-top: 0;">Your Session Request is Live!</h2>
                        <p>Hello <strong>${studentName || 'Learner'}</strong>,</p>
                        <p>Your tutoring request in <strong style="color: #5624d0;">${displaySubject}</strong> has been received and 50 credits have been deducted.</p>
                        <div style="background: #f8fafc; border-left: 4px solid #5624d0; padding: 14px 18px; margin: 18px 0; border-radius: 4px;">
                            <p style="margin: 0 0 6px 0;"><strong>Subject:</strong> ${displaySubject}</p>
                            <p style="margin: 0;"><strong>Doubt:</strong> "${doubtDescription || ''}"</p>
                        </div>
                        <p>Certified tutors have been notified. Once a tutor accepts your request, your dashboard will immediately update with a button to enter the live workspace.</p>
                        <table border="0" cellpadding="0" cellspacing="0" style="margin: 20px 0;">
                            <tr>
                                <td>
                                    <a href="${CLIENT_URL}/home" target="_blank" rel="noopener noreferrer" style="background-color: #5624d0; color: #ffffff !important; padding: 12px 24px; text-decoration: none; border-radius: 6px; font-weight: bold; display: inline-block; font-size: 14px; font-family: Arial, sans-serif;">Go to Dashboard</a>
                                </td>
                            </tr>
                        </table>
                        <hr style="border: none; border-top: 1px solid #d1d7dc; margin: 24px 0 16px 0;" />
                        <p style="color: #94a3b8; font-size: 12px; margin: 0;">Ins-Tute by Strint Technologies</p>
                        <p style="color: #94a3b8; font-size: 12px; margin: 4px 0 0 0;"><a href="https://strinttechnologies.com/" style="color: #7c3aed; text-decoration: none;">https://strinttechnologies.com/</a> • Support: <a href="mailto:hr@strinttechnologies.com" style="color: #7c3aed; text-decoration: none;">hr@strinttechnologies.com</a></p>
                    </div>
                `
            }));
        }

        const results = await Promise.allSettled(emailTasks);
        const succeeded = results.filter(r => r.status === 'fulfilled').length;
        const failed = results.filter(r => r.status === 'rejected');

        if (failed.length > 0) {
            console.warn(`[Notification] ${failed.length} email(s) failed:`, failed.map(f => f.reason?.message));
        }

        console.log(`[Notification] Successfully dispatched ${succeeded} notification email(s) for "${trimmedSubject}"`);
        return { success: true, notifiedCount: succeeded, failedCount: failed.length };

    } catch (error) {
        console.error("[Notification] Error in notifySubjectTeachers:", error);
        return { success: false, error: error.message };
    }
}

// Send approval email when admin approves a teacher verification application
async function sendTutorApprovalEmail(tutorEmail, tutorName) {
    try {
        await sendEmailViaHttpsOrSmtp({
            to: tutorEmail,
            subject: '🎉 Congratulations! Your Teacher Verification has been Approved',
            html: `
                <div style="font-family: Arial, sans-serif; padding: 24px; color: #2d2f31; line-height: 1.6; max-width: 600px; margin: auto; border: 1px solid #e2e8f0; border-radius: 8px;">
                    <h2 style="color: #16a34a; margin-top: 0;">Welcome to the Ins-Tute Teaching Team!</h2>
                    <p>Hello <strong>${tutorName || 'Tutor'}</strong>,</p>
                    <p>Your academic verification application has been reviewed and <strong style="color: #16a34a;">approved</strong> by an administrator.</p>
                    <p>You now have active teaching privileges on Ins-Tute! You can review student doubt requests in your verified subjects and earn 50 credits for each session you resolve.</p>
                    <div style="margin: 20px 0;">
                        <a href="${CLIENT_URL}/tutor" style="background: #16a34a; color: white; padding: 10px 22px; text-decoration: none; border-radius: 6px; font-weight: bold; display: inline-block;">Go to Tutor Feed</a>
                    </div>
                    <hr style="border: none; border-top: 1px solid #d1d7dc; margin: 24px 0 16px 0;" />
                    <p style="color: #94a3b8; font-size: 12px; margin: 0;">Ins-Tute Peer Tutoring Network • Strint Technologies</p>
                </div>
            `
        });
        console.log(`[Notification] Sent approval email to tutor: ${tutorEmail}`);
    } catch (err) {
        console.error('[Notification] Error sending tutor approval email:', err.message);
    }
}

// --- Health Check Route ---
app.get('/', (req, res) => {
    res.json({
        status: 'online',
        service: 'Ins-Tute Backend API',
        database: mongoose.connection.readyState === 1 ? 'connected' : 'connecting_or_disconnected',
        timestamp: new Date().toISOString()
    });
});

// --- Auth Routes ---
app.post('/api/send-otp', otpIpLimiter, async (req, res) => {
    try {
        const { email } = req.body;
        if (!email || !email.trim()) {
            return res.status(400).json({ error: "Email is required." });
        }

        const normalizedEmail = email.toLowerCase().trim();

        // Check if user already exists
        const existingUser = await User.findOne({ email: normalizedEmail });
        if (existingUser) {
            return res.status(400).json({ error: "An account with this email already exists." });
        }

        const isDev = process.env.NODE_ENV !== 'production' || process.env.ALLOW_DEV_OTP === 'true';

        // Check Otp rate limits
        const existingOtp = await Otp.findOne({ email: normalizedEmail });
        if (existingOtp) {
            const now = new Date();
            const lastSent = new Date(existingOtp.lastSentAt || existingOtp.createdAt);
            const diffSeconds = Math.floor((now.getTime() - lastSent.getTime()) / 1000);

            // Reset attempts if more than 5 minutes have passed or in development mode
            if (diffSeconds > 300 || isDev) {
                existingOtp.attempts = 0;
            } else if (diffSeconds < 15) {
                const remaining = 15 - diffSeconds;
                return res.status(429).json({ error: `Please wait ${remaining} seconds before requesting another OTP.` });
            }

            if (existingOtp.attempts >= 10 && !isDev) {
                return res.status(429).json({ error: "Maximum OTP limit reached for this email. Please try again in 15 minutes." });
            }
        }

        // Generate 6-digit random numeric OTP
        const generatedOtp = Math.floor(100000 + Math.random() * 900000).toString();

        console.log(`\n======================================================`);
        console.log(`>>> [VERIFICATION OTP FOR ${normalizedEmail}]: ${generatedOtp}`);
        console.log(`======================================================\n`);

        let emailSent = false;
        let dispatchError = null;

        try {
            await sendEmailViaHttpsOrSmtp({
                to: normalizedEmail,
                subject: `Your Ins-Tute Verification OTP: ${generatedOtp}`,
                html: `
                    <div style="font-family: Arial, sans-serif; padding: 24px; color: #2d2f31; max-width: 600px; margin: auto; border: 1px solid #e2e8f0; border-radius: 8px;">
                        <h2 style="color: #5624d0; margin-top: 0;">Ins-Tute Account Verification</h2>
                        <p>Hello,</p>
                        <p>Thank you for registering on Ins-Tute by Strint Technologies. Please use the 6-digit verification code below to complete your registration:</p>
                        <div style="background: #f3e8ff; border: 1px solid #d8b4fe; padding: 18px; border-radius: 8px; text-align: center; margin: 24px 0;">
                            <span style="font-size: 32px; font-weight: bold; letter-spacing: 6px; color: #6b21a8;">${generatedOtp}</span>
                        </div>
                        <p style="font-size: 14px; color: #64748b;">This OTP is valid for 15 minutes. If you did not request this verification code, please disregard this email.</p>
                        <hr style="border: none; border-top: 1px solid #e2e8f0; margin: 24px 0 16px 0;" />
                        <p style="font-size: 12px; color: #94a3b8; margin: 0 0 4px 0;">
                            Ins-Tute by Strint Technologies • <a href="https://strinttechnologies.com/" style="color: #7c3aed; text-decoration: none;">https://strinttechnologies.com/</a>
                        </p>
                        <p style="font-size: 12px; color: #94a3b8; margin: 0;">
                            Support: <a href="mailto:hr@strinttechnologies.com" style="color: #7c3aed; text-decoration: none;">hr@strinttechnologies.com</a>
                        </p>
                    </div>
                `,
                text: `Your Ins-Tute verification OTP is: ${generatedOtp}. Valid for 15 minutes.`
            });
            emailSent = true;
        } catch (err) {
            dispatchError = err;
            console.error('[OTP Dispatch Notice]:', err.message);
        }

        // If email failed, fail the request - NEVER reveal OTP to the client
        if (!emailSent) {
            console.error(`[OTP Error] Failed to send email to ${normalizedEmail}:`, dispatchError?.message);
            return res.status(500).json({
                error: dispatchError?.message || "Failed to dispatch verification OTP to your email. Outbound mail blocked by host."
            });
        }

        // Save / update OTP document in MongoDB only after successful dispatch
        if (existingOtp) {
            existingOtp.otp = generatedOtp;
            existingOtp.failedAttempts = 0;
            existingOtp.lastSentAt = new Date();
            existingOtp.attempts = (existingOtp.attempts || 0) + 1;
            await existingOtp.save();
        } else {
            const newOtpDoc = new Otp({
                email: normalizedEmail,
                otp: generatedOtp,
                attempts: 1,
                failedAttempts: 0,
                lastSentAt: new Date(),
                createdAt: new Date()
            });
            await newOtpDoc.save();
        }

        console.log(`[OTP] Email dispatched successfully to: ${normalizedEmail}`);
        return res.json({ message: "Verification OTP sent successfully to your email. Please check your inbox." });
    } catch (err) {
        console.error('[OTP Error]:', err);
        res.status(500).json({ error: err.message || "Failed to process verification OTP." });
    }
});

// Secure Signup with bcrypt password hashing
app.post('/api/signup', authLimiter, async (req, res) => {
    try {
        const { name, email, password, otp } = req.body;
        const normalizedEmail = (email || '').toLowerCase().trim();

        if (!name || !name.trim()) {
            return res.status(400).json({ error: 'Full name is required.' });
        }
        if (!normalizedEmail || !validator.isEmail(normalizedEmail)) {
            return res.status(400).json({ error: 'A valid email address is required.' });
        }
        if (!password || password.length < 6) {
            return res.status(400).json({ error: 'Password must be at least 6 characters.' });
        }
        if (!otp || !otp.toString().trim()) {
            return res.status(400).json({ error: 'Verification OTP is required.' });
        }

        // Verify OTP record
        const otpRecord = await Otp.findOne({ email: normalizedEmail });
        if (!otpRecord) {
            return res.status(400).json({ error: "Invalid or expired verification OTP. Please request a new one." });
        }

        if (otpRecord.otp !== otp.toString().trim()) {
            otpRecord.failedAttempts += 1;
            if (otpRecord.failedAttempts >= 5) {
                await Otp.deleteOne({ email: normalizedEmail });
                return res.status(429).json({
                    error: "Too many incorrect OTP guesses. This OTP has been invalidated—please request a new code."
                });
            }
            await otpRecord.save();
            return res.status(400).json({
                error: `Incorrect OTP. You have ${5 - otpRecord.failedAttempts} attempt(s) remaining.`
            });
        }

        const existingUser = await User.findOne({ email: normalizedEmail });
        if (existingUser) {
            return res.status(400).json({ error: 'Email already registered' });
        }

        // Hash password with bcrypt (saltRounds = 12)
        const salt = await bcrypt.genSalt(12);
        const hashedPassword = await bcrypt.hash(password, salt);

        const newUser = new User({
            name: validator.escape(name.trim()),
            email: normalizedEmail,
            password: hashedPassword,
            role: 'student',
            credits: 1000
        });
        await newUser.save();

        // Delete used OTP
        await Otp.deleteOne({ email: normalizedEmail });

        const token = generateToken(newUser);

        res.status(201).json({
            name: newUser.name,
            email: newUser.email,
            role: newUser.role,
            credits: newUser.credits,
            token
        });
    } catch (err) {
        res.status(500).json({ error: isProduction ? 'Signup failed. Please try again.' : err.message });
    }
});

// Secure Login with bcrypt comparison & JWT token issuance
app.post('/api/login', authLimiter, async (req, res) => {
    try {
        const { email, password } = req.body;
        const normalizedEmail = (email || '').toLowerCase().trim();

        if (!normalizedEmail || !password) {
            return res.status(400).json({ error: 'Email and password are required.' });
        }

        // Environment-configured Admin Check (no hardcoded passwords in source code)
        const envAdminEmail = (process.env.ADMIN_EMAIL || '').toLowerCase().trim();
        const envAdminPassword = process.env.ADMIN_PASSWORD || '';

        if (envAdminEmail && envAdminPassword && normalizedEmail === envAdminEmail && password === envAdminPassword) {
            const adminUser = { id: 'admin_sys', name: 'System Admin', email: normalizedEmail, role: 'admin' };
            const token = generateToken(adminUser);
            return res.json({ name: 'System Admin', email: normalizedEmail, role: 'admin', credits: 9999, token });
        }

        const user = await User.findOne({ email: normalizedEmail });
        if (!user) {
            return res.status(401).json({ error: 'Invalid email or password' });
        }

        // Compare password: support bcrypt hashes and transparently upgrade legacy plain-text passwords
        let isMatch = false;
        if (user.password.startsWith('$2a$') || user.password.startsWith('$2b$')) {
            isMatch = await bcrypt.compare(password, user.password);
        } else {
            isMatch = (user.password === password);
            if (isMatch) {
                // Auto-upgrade legacy password to bcrypt (12 rounds)
                user.password = await bcrypt.hash(password, 12);
                await user.save();
            }
        }

        if (!isMatch) {
            return res.status(401).json({ error: 'Invalid email or password' });
        }

        // Check if teacher verification was approved in applications
        const approvedApp = await Application.findOne({
            email: normalizedEmail,
            status: 'Approved'
        });

        let currentRole = user.role;
        if (approvedApp && currentRole !== 'admin') {
            currentRole = 'tutor';
            if (user.role !== 'tutor') {
                user.role = 'tutor';
                await user.save();
            }
        }

        const token = generateToken({ _id: user._id, email: user.email, role: currentRole, name: user.name });

        res.json({
            name: user.name,
            email: user.email,
            role: currentRole,
            credits: user.credits !== undefined ? user.credits : 1000,
            token
        });
    } catch (err) {
        res.status(500).json({ error: isProduction ? 'Login failed.' : err.message });
    }
});

// --- Remote Code Execution via Judge0 Proxy ---
app.post('/api/execute-code', verifyToken, codeExecLimiter, async (req, res) => {
    try {
        const { source_code, language_id, stdin } = req.body;

        if (typeof source_code !== 'string' || !source_code.trim()) {
            return res.status(400).json({ error: 'source_code is required and must be non-empty.' });
        }

        if (source_code.length > 20000) {
            return res.status(400).json({ error: 'source_code exceeds maximum allowed limit of 20,000 characters.' });
        }

        // Allowlist of supported Judge0 language IDs:
        // 50: C (GCC), 54: C++ (G++), 62: Java, 63: JavaScript, 71: Python,
        // 51: C#, 60: Go, 68: PHP, 73: Rust, 82: SQL
        const SUPPORTED_LANGUAGES = [50, 54, 62, 63, 71, 51, 60, 68, 73, 82];
        const langId = Number(language_id);
        if (!SUPPORTED_LANGUAGES.includes(langId)) {
            return res.status(400).json({
                error: `Unsupported language_id: ${language_id}. Supported languages: ${SUPPORTED_LANGUAGES.join(', ')}.`
            });
        }

        if (stdin && (typeof stdin !== 'string' || stdin.length > 5000)) {
            return res.status(400).json({ error: 'stdin must be a string of at most 5,000 characters.' });
        }

        const judge0Url = (process.env.JUDGE0_API_URL || 'https://ce.judge0.com').replace(/\/+$/, '');
        const headers = { 'Content-Type': 'application/json' };

        if (process.env.JUDGE0_API_KEY && process.env.JUDGE0_API_KEY.trim()) {
            headers['X-RapidAPI-Key'] = process.env.JUDGE0_API_KEY.trim();
            headers['X-RapidAPI-Host'] = (process.env.JUDGE0_API_HOST || 'judge0-ce.p.rapidapi.com').trim();
        }

        const upstreamRes = await fetch(`${judge0Url}/submissions?base64_encoded=false&wait=true`, {
            method: 'POST',
            headers,
            body: JSON.stringify({
                source_code,
                language_id: langId,
                stdin: stdin || '',
                cpu_time_limit: 5,
                memory_limit: 128000
            })
        });

        if (!upstreamRes.ok) {
            const errBody = await upstreamRes.text().catch(() => '');
            console.error('[Judge0 Upstream Error]:', upstreamRes.status, errBody);
            return res.status(502).json({ error: 'Upstream code execution service encountered an error. Please try again.' });
        }

        const result = await upstreamRes.json();

        // Sanitize response and avoid leaking internal metadata
        res.json({
            stdout: result.stdout || null,
            stderr: result.stderr || null,
            compile_output: result.compile_output || null,
            status: result.status || null,
            time: result.time || null,
            memory: result.memory || null
        });

    } catch (err) {
        console.error('[Execute Code Error]:', err);
        res.status(500).json({ error: isProduction ? 'Failed to execute code.' : err.message });
    }
});

// --- Application Routes (RBAC Protected) ---
// Admin can view all applications; users can view their own application
app.get('/api/applications', verifyToken, async (req, res) => {
    try {
        if (req.user.role === 'admin') {
            const applications = await Application.find().sort({ _id: -1 });
            return res.json(applications);
        }
        // Non-admin can only inspect their own application
        const applications = await Application.find({ email: req.user.email }).sort({ _id: -1 });
        res.json(applications);
    } catch (err) {
        res.status(500).json({ error: isProduction ? 'Failed to fetch applications.' : err.message });
    }
});

// Route-specific 10mb parser for transcript / proof uploads
app.post('/api/applications', verifyToken, express.json({ limit: '10mb' }), async (req, res) => {
    try {
        const { name, subjects, score, proofFile, fileName } = req.body;
        // IDOR Prevention: enforce applicant's authenticated email
        const userEmail = req.user.email;

        const existing = await Application.findOne({
            email: userEmail,
            status: { $in: ['Pending', 'Approved'] }
        });

        if (existing) {
            return res.status(400).json({
                error: `You already have an active application that is currently ${existing.status.toLowerCase()}.`
            });
        }

        const safeName = validator.escape((name || req.user.name || '').trim());
        const safeSubjects = Array.isArray(subjects) ? subjects.map(s => validator.escape(String(s).trim())) : [];
        const safeFileName = fileName ? validator.escape(String(fileName).trim()) : 'transcript.pdf';

        const updatedApp = await Application.findOneAndUpdate(
            { email: userEmail },
            {
                name: safeName,
                email: userEmail,
                subjects: safeSubjects,
                score: Math.min(100, Math.max(0, Number(score) || 0)),
                proofFile: proofFile || '',
                fileName: safeFileName,
                status: 'Pending'
            },
            { upsert: true, new: true, setDefaultsOnInsert: true }
        );

        res.status(201).json(updatedApp);
    } catch (err) {
        res.status(500).json({ error: isProduction ? 'Failed to submit application.' : err.message });
    }
});

// Admin Review Decision Route (Strictly Admin Only)
app.patch('/api/applications/:id', verifyToken, requireAdmin, async (req, res) => {
    try {
        const { status } = req.body;
        if (!['Pending', 'Approved', 'Rejected', 'Revoked'].includes(status)) {
            return res.status(400).json({ error: 'Invalid application status.' });
        }

        const updatedApp = await Application.findByIdAndUpdate(
            req.params.id,
            { status },
            { new: true }
        );
        if (!updatedApp) {
            return res.status(404).json({ error: 'Application not found' });
        }

        if (status === 'Approved') {
            await User.findOneAndUpdate({ email: updatedApp.email }, { role: 'tutor' });
            sendTutorApprovalEmail(updatedApp.email, updatedApp.name).catch(() => {});
        } else if (status === 'Revoked' || status === 'Rejected') {
            await User.findOneAndUpdate({ email: updatedApp.email }, { role: 'student' });
        }

        res.json(updatedApp);
    } catch (err) {
        res.status(500).json({ error: isProduction ? 'Failed to update application.' : err.message });
    }
});

// --- Session Request Routes (IDOR Protected) ---
app.get('/api/session-requests', verifyToken, async (req, res) => {
    try {
        const userEmail = req.user.email;
        const userRole = req.user.role;

        // Admin can view all requests
        if (userRole === 'admin') {
            const requests = await SessionRequest.find().sort({ _id: -1 });
            return res.json(requests);
        }

        // Tutors can view all Pending / Open requests and any sessions assigned to them
        if (userRole === 'tutor') {
            const requests = await SessionRequest.find({
                $or: [
                    { status: 'Pending' },
                    { status: 'Open' },
                    { tutorEmail: userEmail }
                ]
            }).sort({ _id: -1 });
            return res.json(requests);
        }

        // Students strictly see only their own session requests
        const requests = await SessionRequest.find({
            studentEmail: userEmail
        }).sort({ _id: -1 });
        return res.json(requests);

    } catch (err) {
        res.status(500).json({ error: isProduction ? 'Failed to retrieve session requests.' : err.message });
    }
});

app.get('/api/session-requests/:id', verifyToken, async (req, res) => {
    try {
        const session = await SessionRequest.findById(req.params.id);
        if (!session) {
            return res.status(404).json({ error: 'Session not found' });
        }

        // IDOR Check: user must be the requesting student, assigned tutor, or admin
        const isParticipant =
            req.user.role === 'admin' ||
            session.studentEmail === req.user.email ||
            session.tutorEmail === req.user.email ||
            (req.user.role === 'tutor' && session.status === 'Pending');

        if (!isParticipant) {
            return res.status(403).json({ error: 'Access denied: You are not authorized to view this session.' });
        }

        res.json(session);
    } catch (err) {
        res.status(500).json({ error: isProduction ? 'Failed to fetch session.' : err.message });
    }
});

app.post('/api/session-requests', verifyToken, async (req, res) => {
    try {
        const { subject, description } = req.body;
        // IDOR Protection: Always bind session to the authenticated user's email & name
        const studentEmail = req.user.email;
        const studentName = req.user.name || 'Student';
        const COST = 50;

        if (!subject || !subject.trim()) {
            return res.status(400).json({ error: 'Subject is required.' });
        }
        if (!description || !description.trim()) {
            return res.status(400).json({ error: 'Doubt description is required.' });
        }

        const user = await User.findOne({ email: studentEmail });
        if (!user) {
            return res.status(404).json({ error: 'User account not found.' });
        }

        const currentCredits = user.credits !== undefined ? user.credits : 1000;
        if (currentCredits < COST) {
            return res.status(400).json({
                error: `Insufficient credits balance. You need at least ${COST} credits to request a session.`
            });
        }

        user.credits = currentCredits - COST;
        await user.save();

        const safeSubject = validator.escape(subject.trim());
        const safeDescription = validator.escape(description.trim());

        const newReq = new SessionRequest({
            subject: safeSubject,
            description: safeDescription,
            studentName,
            studentEmail,
            status: 'Pending',
            createdAt: new Date().toLocaleDateString()
        });
        await newReq.save();

        // 1. Real-time broadcast to connected tutors and students
        io.emit('new-session-request', newReq);

        // 2. Automatically notify certified teachers via Email
        notifySubjectTeachers(safeSubject, studentName, safeDescription, studentEmail)
            .then(result => console.log('[Notification result]:', result))
            .catch(err => console.error('[Notification error]:', err));

        res.status(201).json(newReq);
    } catch (err) {
        res.status(500).json({ error: isProduction ? 'Failed to create session request.' : err.message });
    }
});

app.patch('/api/session-requests/:id', verifyToken, async (req, res) => {
    try {
        const { status, acceptedAt } = req.body;
        const existingReq = await SessionRequest.findById(req.params.id);
        if (!existingReq) {
            return res.status(404).json({ error: 'Session request not found' });
        }

        // Ownership/Authorization check
        const isStudent = existingReq.studentEmail === req.user.email;
        const isAssignedTutor = existingReq.tutorEmail === req.user.email;
        const isTutor = req.user.role === 'tutor';
        const isAdmin = req.user.role === 'admin';

        if (!isStudent && !isAssignedTutor && !isTutor && !isAdmin) {
            return res.status(403).json({ error: 'Access denied: You are not authorized to update this session.' });
        }

        // Tutor Accepting a Session
        if (status === 'Accepted') {
            if (!isTutor && !isAdmin) {
                return res.status(403).json({ error: 'Only verified tutors can accept student sessions.' });
            }
            if (existingReq.status !== 'Pending' && existingReq.status !== 'Open') {
                return res.status(400).json({ error: 'This session has already been accepted or resolved.' });
            }
            existingReq.status = 'Accepted';
            existingReq.tutorName = req.user.name || 'Tutor';
            existingReq.tutorEmail = req.user.email;
            existingReq.acceptedAt = acceptedAt || new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
            await existingReq.save();

            io.emit('session-accepted', existingReq);
            return res.json(existingReq);
        }

        // Tutor or Admin Completing a Session
        if (status === 'Completed') {
            if (!isAssignedTutor && !isAdmin) {
                return res.status(403).json({ error: 'Only the assigned tutor or admin can complete this session.' });
            }
            if (existingReq.status !== 'Completed') {
                existingReq.status = 'Completed';
                await existingReq.save();

                // Award 50 credits to tutor
                if (existingReq.tutorEmail) {
                    await User.findOneAndUpdate(
                        { email: existingReq.tutorEmail },
                        { $inc: { credits: 50 } }
                    );
                }
                io.emit('session-completed', existingReq);
            }
            return res.json(existingReq);
        }

        // Student Cancelling their Pending Session
        if (status === 'Cancelled') {
            if (!isStudent && !isAdmin) {
                return res.status(403).json({ error: 'Only the student who requested this session can cancel it.' });
            }
            if (existingReq.status === 'Pending') {
                existingReq.status = 'Cancelled';
                await existingReq.save();
                // Refund credits
                await User.findOneAndUpdate(
                    { email: existingReq.studentEmail },
                    { $inc: { credits: 50 } }
                );
            }
            return res.json(existingReq);
        }

        res.status(400).json({ error: 'Invalid session status transition requested.' });
    } catch (err) {
        res.status(500).json({ error: isProduction ? 'Failed to update session.' : err.message });
    }
});

// --- Chat Routes ---
app.get('/api/chat/:sessionId', verifyToken, async (req, res) => {
    try {
        const messages = await ChatMessage.find({ sessionId: req.params.sessionId }).sort({ createdAt: 1 });
        res.json(messages);
    } catch (err) {
        res.status(500).json({ error: isProduction ? 'Failed to load chat messages.' : err.message });
    }
});

app.post('/api/chat/:sessionId', verifyToken, async (req, res) => {
    try {
        const { text, time } = req.body;
        if (!text || !text.trim()) {
            return res.status(400).json({ error: 'Message text is required.' });
        }

        const safeText = validator.escape(text.trim());
        const safeSender = validator.escape(req.user.name || 'User');

        const newMsg = new ChatMessage({
            sessionId: req.params.sessionId,
            sender: safeSender,
            text: safeText,
            time: time || new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
        });
        await newMsg.save();
        res.status(201).json(newMsg);
    } catch (err) {
        res.status(500).json({ error: isProduction ? 'Failed to send message.' : err.message });
    }
});

// --- Workspace Code Routes ---
app.get('/api/workspace/code/:sessionId', verifyToken, async (req, res) => {
    try {
        let ws = await WorkspaceCode.findOne({ sessionId: req.params.sessionId });
        if (!ws) {
            ws = { code: '', language: 'c' };
        }
        res.json(ws);
    } catch (err) {
        res.status(500).json({ error: isProduction ? 'Failed to load workspace code.' : err.message });
    }
});

app.post('/api/workspace/code/:sessionId', verifyToken, async (req, res) => {
    try {
        const { code, language } = req.body;
        const updated = await WorkspaceCode.findOneAndUpdate(
            { sessionId: req.params.sessionId },
            { code: code || '', language: language || 'c', updatedAt: Date.now() },
            { new: true, upsert: true }
        );
        res.json(updated);
    } catch (err) {
        res.status(500).json({ error: isProduction ? 'Failed to save workspace code.' : err.message });
    }
});

// --- User Wallet & Credit Routes (IDOR Protected) ---
app.get('/api/users/credits/:email', verifyToken, async (req, res) => {
    try {
        const normalizedEmail = (req.params.email || '').toLowerCase().trim();

        // IDOR Check: user can only inspect their own wallet balance unless admin
        if (req.user.email !== normalizedEmail && req.user.role !== 'admin') {
            return res.status(403).json({ error: 'Access denied: You cannot view another user’s credit balance.' });
        }

        const user = await User.findOne({ email: normalizedEmail }).select('-password');
        if (!user) return res.status(404).json({ error: 'User not found' });
        res.json({ credits: user.credits !== undefined ? user.credits : 1000 });
    } catch (err) {
        res.status(500).json({ error: isProduction ? 'Failed to retrieve balance.' : err.message });
    }
});

// Administrative Transaction Route (Admin only)
app.post('/api/users/transaction', verifyToken, requireAdmin, async (req, res) => {
    try {
        const { email, amount } = req.body;
        const normalizedEmail = (email || '').toLowerCase().trim();
        const user = await User.findOne({ email: normalizedEmail });

        if (!user) return res.status(404).json({ error: 'User not found' });

        const currentCredits = user.credits !== undefined ? user.credits : 1000;
        const delta = Number(amount) || 0;
        if (currentCredits + delta < 0) {
            return res.status(400).json({ error: 'Insufficient credits balance' });
        }

        user.credits = currentCredits + delta;
        await user.save();
        res.json({ success: true, credits: user.credits });
    } catch (err) {
        res.status(500).json({ error: isProduction ? 'Transaction failed.' : err.message });
    }
});

// --- Reviews Routes ---
app.post('/api/reviews', verifyToken, async (req, res) => {
    try {
        const { sessionId, tutorEmail, rating, comment } = req.body;
        const studentEmail = req.user.email; // IDOR check: enforce student's own identity

        const existingReview = await Review.findOne({ sessionId: String(sessionId) });
        if (existingReview) {
            return res.status(400).json({ error: 'Review already submitted for this session.' });
        }

        const safeComment = comment ? validator.escape(comment.trim()) : '';

        const newReview = new Review({
            sessionId: String(sessionId),
            tutorEmail: (tutorEmail || '').toLowerCase().trim(),
            studentEmail,
            rating: Math.min(5, Math.max(1, Number(rating) || 5)),
            comment: safeComment
        });
        await newReview.save();
        res.status(201).json(newReview);
    } catch (err) {
        res.status(500).json({ error: isProduction ? 'Failed to submit review.' : err.message });
    }
});

app.get('/api/reviews/session/:sessionId', verifyToken, async (req, res) => {
    try {
        const review = await Review.findOne({ sessionId: String(req.params.sessionId) });
        res.json(review || { exists: false });
    } catch (err) {
        res.status(500).json({ error: isProduction ? 'Failed to fetch review.' : err.message });
    }
});

// --- Socket.io Real-Time Signalling, Code Sync & Chat ---
io.on('connection', (socket) => {
    console.log(`User connected: ${socket.id}`);

    socket.on('join-room', (sessionId) => {
        socket.join(sessionId);
        console.log(`User ${socket.id} joined room: ${sessionId}`);
    });

    socket.on('send-message', ({ room, message }) => {
        socket.to(room).emit('receive-message', message);
    });

    socket.on('code-change', ({ room, code }) => {
        socket.to(room).emit('code-change', code);
    });

    socket.on('language-change', ({ room, language }) => {
        socket.to(room).emit('language-change', language);
    });

    socket.on('session-completed', ({ room }) => {
        socket.to(room).emit('session-completed');
    });

    socket.on('offer', ({ room, offer }) => {
        socket.to(room).emit('offer', offer);
    });

    socket.on('answer', ({ room, answer }) => {
        socket.to(room).emit('answer', answer);
    });

    socket.on('ice-candidate', ({ room, candidate }) => {
        socket.to(room).emit('ice-candidate', candidate);
    });

    socket.on('disconnect', () => {
        console.log(`User disconnected: ${socket.id}`);
    });
});

// --- Centralized Error Handling Middleware (Suppresses Stack Traces in Production) ---
app.use((err, req, res, next) => {
    console.error('[Unhandled Internal Error]:', err);
    res.status(err.status || 500).json({
        error: isProduction ? 'An unexpected server error occurred.' : err.message
    });
});

// --- Server Startup ---
const PORT = process.env.PORT || 5000;
server.listen(PORT, () => console.log(`Server running on port ${PORT}`));
