import React, { useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import './TermsAndPrivacy.css';

export default function TermsAndPrivacy() {
    const location = useLocation();
    const isPrivacy = location.pathname.includes('privacy');
    const [activeTab, setActiveTab] = useState(isPrivacy ? 'privacy' : 'terms');

    return (
        <div className="legal-container">
            <nav className="legal-navbar">
                <div className="legal-brand">
                    <span className="legal-brand-title">Ins-Tute</span>
                    <span className="legal-brand-badge">Strint Technologies</span>
                </div>
                <Link to="/signup" className="legal-back-btn">
                    &larr; Back to Sign Up
                </Link>
            </nav>

            <div className="legal-content-wrapper">
                <div className="legal-tabs">
                    <button
                        className={`legal-tab-btn ${activeTab === 'terms' ? 'active' : ''}`}
                        onClick={() => setActiveTab('terms')}
                    >
                        Terms and Conditions
                    </button>
                    <button
                        className={`legal-tab-btn ${activeTab === 'privacy' ? 'active' : ''}`}
                        onClick={() => setActiveTab('privacy')}
                    >
                        Privacy Policy
                    </button>
                </div>

                {activeTab === 'terms' ? (
                    <div className="legal-card">
                        <h1>Strint Technologies — Terms and Conditions</h1>
                        <div className="legal-date">Last Updated: November 17, 2026</div>

                        <p>
                            Welcome to <strong>Ins-Tute</strong>, a peer tutoring and collaborative learning platform operated by <strong>Strint Technologies</strong> ("Company", "we", "us", or "our"). By registering, accessing, or using our platform, you ("User", "Student", or "Tutor") agree to comply with and be bound by the following Terms and Conditions. Please read them carefully before creating an account.
                        </p>

                        <h3>1. Acceptance of Agreement</h3>
                        <p>
                            By checking the "I agree to the Terms and Conditions" box during registration or by accessing the Ins-Tute platform, you acknowledge that you have read, understood, and agree to be bound by these Terms, as well as our Privacy Policy. If you do not agree to these terms, you must not register or use our services.
                        </p>

                        <h3>2. Platform Description (Ins-Tute)</h3>
                        <p>
                            Ins-Tute is a peer-to-peer tutoring and collaborative learning ecosystem designed to connect students seeking academic assistance with verified student experts ("Tutors") across various technical and academic disciplines. Strint Technologies provides the underlying software infrastructure, real-time code editing workspaces, credit-based session routing, and email notification systems.
                        </p>

                        <h3>3. User Accounts & Registration</h3>
                        <ul>
                            <li><strong>Eligibility:</strong> You must be a registered student or approved educator to use this platform.</li>
                            <li><strong>Account Security:</strong> You are responsible for maintaining the confidentiality of your account credentials (including password and registered email). You agree to notify Strint Technologies immediately of any unauthorized use of your account.</li>
                            <li><strong>Role Verification:</strong> Users applying to become Tutors must undergo verification and approval by platform administrators before receiving session requests and student inquiries.</li>
                        </ul>

                        <h3>4. Credit System & Transactions</h3>
                        <ul>
                            <li><strong>Credits Usage:</strong> Ins-Tute operates on a digital credit system. Submitting a session request requires a specified deduction of platform credits (e.g., 50 credits per session).</li>
                            <li><strong>Non-Refundable:</strong> Credits utilized for session requests, once processed, are non-refundable except under explicit administrative review by Strint Technologies.</li>
                        </ul>

                        <h3>5. Code of Conduct & Acceptable Use</h3>
                        <p>Users agree not to use the Ins-Tute platform to:</p>
                        <ul>
                            <li>Transmit malicious code, scripts, exploits, or engage in unauthorized cybersecurity attacks against the platform or other users.</li>
                            <li>Share offensive, harassing, plagiarized, or inappropriate content during tutoring sessions or within the collaborative workspace.</li>
                            <li>Misrepresent their identity, academic credentials, or subject expertise.</li>
                        </ul>

                        <h3>6. Intellectual Property Rights</h3>
                        <p>
                            All platform source code, UI designs, software architecture, trademarks, and documentation related to Ins-Tute and Strint Technologies remain the exclusive intellectual property of Strint Technologies. Users retain ownership of their original code written within the collaborative workspace, but grant Strint Technologies a license to process and store data necessary for platform functionality.
                        </p>

                        <h3>7. Limitation of Liability</h3>
                        <p>
                            Strint Technologies provides the Ins-Tute platform on an "as-is" and "as-available" basis. We do not guarantee uninterrupted service, nor do we warrant the absolute accuracy of peer-provided tutoring advice. Strint Technologies shall not be held liable for any indirect, incidental, or consequential damages arising from the use of the platform.
                        </p>

                        <h3>8. Modifications to Terms</h3>
                        <p>
                            Strint Technologies reserves the right to modify, update, or amend these Terms and Conditions at any time. Continued use of Ins-Tute following any changes constitutes your acceptance of the revised terms.
                        </p>

                        <h3>9. Governing Law</h3>
                        <p>
                            These terms shall be governed by and construed in accordance with the laws applicable to Strint Technologies operating jurisdictions, without regard to conflict of law principles.
                        </p>

                        <h3>10. Contact Information</h3>
                        <p>For any questions, legal inquiries, or support regarding these Terms and Conditions, please contact us at:</p>
                        <div className="legal-contact-box">
                            <p><strong>Website:</strong> <a href="https://strinttechnologies.com/" target="_blank" rel="noopener noreferrer">https://strinttechnologies.com/</a></p>
                            <p><strong>Support Email:</strong> <a href="mailto:hr@strinttechnologies.com">hr@strinttechnologies.com</a></p>
                        </div>
                    </div>
                ) : (
                    <div className="legal-card">
                        <h1>Strint Technologies — Privacy Policy</h1>
                        <div className="legal-date">Last Updated: November 17, 2026</div>

                        <p>
                            At <strong>Strint Technologies</strong> ("Company", "we", "us", or "our"), we respect your privacy and are committed to protecting the personal data of all users accessing our platforms, including the Ins-Tute peer tutoring application. This Privacy Policy explains how we collect, use, store, and safeguard your information when you register, use our services, or interact with our web applications.
                        </p>

                        <h3>1. Information We Collect</h3>
                        <p>We collect information necessary to provide, secure, and improve our services:</p>
                        <ul>
                            <li><strong>Account Registration Data:</strong> When you sign up for Ins-Tute, we collect your full name, email address, password hash, and designated user role (Student, Tutor, or Admin).</li>
                            <li><strong>Profile & Application Data:</strong> For users applying to become verified Tutors, we collect academic credentials, subject expertise lists, and verification application status.</li>
                            <li><strong>Platform Activity & Session Data:</strong> We record session requests, doubt descriptions, credit balances, transaction history, and collaborative workspace code edits necessary for peer tutoring functionality.</li>
                            <li><strong>Automated Communications:</strong> We process email addresses and message content when sending automated notifications (such as tutor alerts via Nodemailer) regarding session requests.</li>
                        </ul>

                        <h3>2. How We Use Your Information</h3>
                        <p>Strint Technologies uses the collected data for the following purposes:</p>
                        <ul>
                            <li>To operate, maintain, and provide the features of Ins-Tute and other company software services.</li>
                            <li>To manage user authentication, role-based access control, and credit-system transactions.</li>
                            <li>To send automated email alerts to verified tutors regarding student session requests and academic inquiries.</li>
                            <li>To monitor platform security, debug technical issues, and protect against unauthorized or malicious access.</li>
                        </ul>

                        <h3>3. Data Storage & Security</h3>
                        <ul>
                            <li><strong>Database Security:</strong> User credentials, session records, and application data are securely stored using MongoDB with Mongoose data modeling.</li>
                            <li><strong>Authentication:</strong> Passwords are encrypted/hashed, and sensitive credentials (such as SMTP server keys) are securely managed via environment variables.</li>
                            <li><strong>Data Retention:</strong> We retain your personal data only for as long as necessary to fulfill the purposes outlined in this policy or to comply with legal and operational obligations.</li>
                        </ul>

                        <h3>4. Sharing of Information</h3>
                        <p>
                            Strint Technologies does not sell, trade, or rent your personal identification information to third parties. We may share data only under the following circumstances:
                        </p>
                        <ul>
                            <li><strong>With Other Users:</strong> When a student posts a session request, relevant details (such as student name, subject, and description) are shared with verified tutors matching that subject via dashboard feeds and email notifications.</li>
                            <li><strong>Legal Compliance:</strong> If required by law, subpoena, or governmental regulation to protect the rights, property, or safety of Strint Technologies, our users, or the public.</li>
                        </ul>

                        <h3>5. Your Data Rights</h3>
                        <p>Depending on your jurisdiction, you have the right to:</p>
                        <ul>
                            <li>Access, update, or correct your personal profile information stored on our platforms.</li>
                            <li>Request the deletion of your account and associated personal data by contacting our support team.</li>
                            <li>Opt out of non-essential communications where applicable.</li>
                        </ul>

                        <h3>6. Changes to This Privacy Policy</h3>
                        <p>
                            Strint Technologies reserves the right to update or modify this Privacy Policy at any time. Any changes will be posted on this page with an updated revision date. We encourage you to review this policy periodically.
                        </p>

                        <h3>7. Contact Us</h3>
                        <p>If you have any questions, concerns, or requests regarding this Privacy Policy or your data, please contact Strint Technologies at:</p>
                        <div className="legal-contact-box">
                            <p><strong>Website:</strong> <a href="https://strinttechnologies.com/" target="_blank" rel="noopener noreferrer">https://strinttechnologies.com/</a></p>
                            <p><strong>Support Email:</strong> <a href="mailto:hr@strinttechnologies.com">hr@strinttechnologies.com</a></p>
                        </div>
                    </div>
                )}
            </div>
        </div>
    );
}

