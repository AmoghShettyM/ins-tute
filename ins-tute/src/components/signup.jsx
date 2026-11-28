import React, { useState, useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { API_URL } from '../utils/api';

export default function Signup() {
    const [name, setName] = useState('');
    const [email, setEmail] = useState('');
    const [password, setPassword] = useState('');
    const [otp, setOtp] = useState('');
    const [otpSent, setOtpSent] = useState(false);
    const [isSendingOtp, setIsSendingOtp] = useState(false);
    const [cooldown, setCooldown] = useState(0);

    const [agreedToTerms, setAgreedToTerms] = useState(false);
    const [error, setError] = useState('');
    const [success, setSuccess] = useState('');

    // Modal & Scroll tracking states
    const [showTermsModal, setShowTermsModal] = useState(false);
    const [showPrivacyModal, setShowPrivacyModal] = useState(false);
    const [hasScrolledTerms, setHasScrolledTerms] = useState(false);
    const [hasScrolledPrivacy, setHasScrolledPrivacy] = useState(false);
    const [hasAcceptedTerms, setHasAcceptedTerms] = useState(false);
    const [hasAcceptedPrivacy, setHasAcceptedPrivacy] = useState(false);

    const navigate = useNavigate();

    // 60-second cooldown timer
    useEffect(() => {
        let timer;
        if (cooldown > 0) {
            timer = setInterval(() => {
                setCooldown((prev) => prev - 1);
            }, 1000);
        }
        return () => clearInterval(timer);
    }, [cooldown]);

    const handleEmailChange = (e) => {
        setEmail(e.target.value);
        if (otpSent) {
            setOtpSent(false);
            setOtp('');
            setError('');
        }
    };

    const handleSendOtp = async () => {
        setError('');
        setSuccess('');

        const normalizedEmail = email.trim().toLowerCase();
        if (!normalizedEmail || !/^\S+@\S+\.\S+$/.test(normalizedEmail)) {
            setError('Please enter a valid email address first.');
            return;
        }

        setIsSendingOtp(true);
        try {
            const response = await fetch(`${API_URL}/api/send-otp`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ email: normalizedEmail })
            });

            const data = await response.json();

            if (response.ok) {
                setOtpSent(true);
                setCooldown(30);
                if (data.devOtp) {
                    setOtp(data.devOtp);
                    setSuccess(data.message || `Verification code: ${data.devOtp}`);
                } else {
                    setSuccess(data.message || 'Verification OTP sent to your email! Please check your inbox.');
                }
            } else {
                setError(data.error || 'Failed to send verification OTP.');
            }
        } catch (err) {
            console.error('Send OTP error:', err);
            setError('Unable to reach the server. Please check your connection.');
        } finally {
            setIsSendingOtp(false);
        }
    };

    const handleTermsScroll = (e) => {
        const { scrollHeight, clientHeight, scrollTop } = e.currentTarget;
        if (Math.abs(scrollHeight - clientHeight - scrollTop) <= 10 || (scrollHeight - scrollTop - clientHeight) <= 10) {
            setHasScrolledTerms(true);
        }
    };

    const handlePrivacyScroll = (e) => {
        const { scrollHeight, clientHeight, scrollTop } = e.currentTarget;
        if (Math.abs(scrollHeight - clientHeight - scrollTop) <= 10 || (scrollHeight - scrollTop - clientHeight) <= 10) {
            setHasScrolledPrivacy(true);
        }
    };

    const handleAcceptTermsModal = () => {
        setHasAcceptedTerms(true);
        setShowTermsModal(false);
        if (hasAcceptedPrivacy) {
            setAgreedToTerms(true);
            setError('');
        }
    };

    const handleAcceptPrivacyModal = () => {
        setHasAcceptedPrivacy(true);
        setShowPrivacyModal(false);
        if (hasAcceptedTerms) {
            setAgreedToTerms(true);
            setError('');
        }
    };

    const handleAgreementCheckboxChange = (e) => {
        if (!hasAcceptedTerms || !hasAcceptedPrivacy) {
            setError('Please open and scroll to the bottom of both the Terms & Conditions and Privacy Policy to accept them before agreeing.');
            setAgreedToTerms(false);
            return;
        }
        setAgreedToTerms(e.target.checked);
        if (e.target.checked) setError('');
    };

    const handleSignupSubmit = async (e) => {
        e.preventDefault();
        setError('');
        setSuccess('');

        if (!otpSent) {
            setError('Please click "Send OTP" to verify your email address.');
            return;
        }

        if (!otp.trim() || otp.trim().length !== 6) {
            setError('Please enter the 6-digit numeric verification OTP sent to your email.');
            return;
        }

        if (!agreedToTerms) {
            setError('You must agree to the Terms and Conditions and Privacy Policy of Strint Technologies to create an account.');
            return;
        }

        try {
            const response = await fetch(`${API_URL}/api/signup`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    name: name.trim(),
                    email: email.trim().toLowerCase(),
                    password,
                    otp: otp.trim()
                })
            });

            const data = await response.json();

            if (response.ok) {
                if (data.token) {
                    localStorage.setItem('token', data.token);
                    localStorage.setItem('currentUser', JSON.stringify(data));
                }
                setSuccess('Account created successfully! Redirecting to login...');
                setTimeout(() => {
                    navigate('/login');
                }, 1500);
            } else {
                setError(data.error || 'Signup failed. Please try again.');
                // If OTP was invalidated due to 5 wrong guesses or expired, reset OTP input and state
                if (response.status === 429 || (data.error && data.error.includes('invalidated'))) {
                    setOtp('');
                    setOtpSent(false);
                }
            }
        } catch (err) {
            console.error('Signup error:', err);
            setError('Server error while connecting to Strint Technologies platform.');
        }
    };

    return (
        <div className="signup-container" style={{ maxWidth: '460px', margin: '40px auto', padding: '32px', background: '#fff', borderRadius: '10px', boxShadow: '0 4px 14px rgba(0,0,0,0.08)', fontFamily: 'Inter, -apple-system, sans-serif', position: 'relative' }}>
            <h2 style={{ marginBottom: '6px', color: '#1f2937', fontSize: '24px', fontWeight: '700' }}>Create an Account</h2>
            <p style={{ color: '#6b7280', fontSize: '14px', marginBottom: '22px' }}>Join the Ins-Tute peer tutoring platform by Strint Technologies.</p>

            {error && (
                <div style={{ background: '#fee2e2', color: '#991b1b', border: '1px solid #fecaca', padding: '10px 14px', borderRadius: '6px', fontSize: '13px', marginBottom: '16px', lineHeight: '1.45' }}>
                    {error}
                </div>
            )}
            {success && (
                <div style={{ background: '#d1fae5', color: '#065f46', border: '1px solid #a7f3d0', padding: '10px 14px', borderRadius: '6px', fontSize: '13px', marginBottom: '16px', lineHeight: '1.45' }}>
                    {success}
                </div>
            )}

            <form onSubmit={handleSignupSubmit}>
                <div style={{ marginBottom: '16px' }}>
                    <label style={{ display: 'block', fontSize: '13px', fontWeight: '600', marginBottom: '6px', color: '#374151' }}>Full Name</label>
                    <input
                        type="text"
                        value={name}
                        onChange={(e) => setName(e.target.value)}
                        required
                        style={{ width: '100%', padding: '10px 12px', border: '1px solid #d1d5db', borderRadius: '6px', fontSize: '14px', boxSizing: 'border-box' }}
                        placeholder="Enter your full name"
                    />
                </div>

                <div style={{ marginBottom: '16px' }}>
                    <label style={{ display: 'block', fontSize: '13px', fontWeight: '600', marginBottom: '6px', color: '#374151' }}>Email Address</label>
                    <div style={{ display: 'flex', gap: '8px' }}>
                        <input
                            type="email"
                            value={email}
                            onChange={handleEmailChange}
                            required
                            style={{ flex: 1, padding: '10px 12px', border: '1px solid #d1d5db', borderRadius: '6px', fontSize: '14px', boxSizing: 'border-box' }}
                            placeholder="Enter your email"
                        />
                        <button
                            type="button"
                            onClick={handleSendOtp}
                            disabled={isSendingOtp || cooldown > 0}
                            style={{
                                background: cooldown > 0 ? '#9ca3af' : '#5624d0',
                                color: '#fff',
                                border: 'none',
                                padding: '10px 16px',
                                borderRadius: '6px',
                                fontWeight: '600',
                                fontSize: '13px',
                                cursor: cooldown > 0 ? 'not-allowed' : 'pointer',
                                whiteSpace: 'nowrap',
                                transition: 'background 0.2s'
                            }}
                        >
                            {isSendingOtp ? 'Sending...' : cooldown > 0 ? `Resend (${cooldown}s)` : otpSent ? 'Resend OTP' : 'Send OTP'}
                        </button>
                    </div>
                </div>

                {/* 6-Digit Numeric OTP Field (Revealed once OTP is dispatched) */}
                {otpSent && (
                    <div style={{ marginBottom: '16px', background: '#faf5ff', padding: '14px', borderRadius: '8px', border: '1px solid #e9d5ff' }}>
                        <label style={{ display: 'block', fontSize: '13px', fontWeight: '600', marginBottom: '6px', color: '#581c87' }}>
                            Email Verification OTP (6 Digits)
                        </label>
                        <input
                            type="text"
                            maxLength={6}
                            value={otp}
                            onChange={(e) => setOtp(e.target.value.replace(/\D/g, '').slice(0, 6))}
                            required
                            style={{
                                width: '100%',
                                padding: '10px 12px',
                                border: '1px solid #c084fc',
                                borderRadius: '6px',
                                fontSize: '18px',
                                letterSpacing: '4px',
                                textAlign: 'center',
                                fontWeight: '700',
                                color: '#581c87',
                                boxSizing: 'border-box',
                                background: '#fff'
                            }}
                            placeholder="••••••"
                        />
                        <p style={{ margin: '6px 0 0 0', fontSize: '12px', color: '#7e22ce' }}>
                            Check your inbox for the code from <strong>Ins-Tute by Strint Technologies</strong>.
                        </p>
                    </div>
                )}

                <div style={{ marginBottom: '20px' }}>
                    <label style={{ display: 'block', fontSize: '13px', fontWeight: '600', marginBottom: '6px', color: '#374151' }}>Password</label>
                    <input
                        type="password"
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        required
                        style={{ width: '100%', padding: '10px 12px', border: '1px solid #d1d5db', borderRadius: '6px', fontSize: '14px', boxSizing: 'border-box' }}
                        placeholder="Create a password"
                    />
                </div>

                {/* Terms and Conditions Checkbox with Hyperlinks */}
                <div style={{ display: 'flex', alignItems: 'flex-start', gap: '10px', marginBottom: '22px' }}>
                    <input
                        type="checkbox"
                        id="terms"
                        checked={agreedToTerms}
                        onChange={handleAgreementCheckboxChange}
                        style={{ marginTop: '3px', cursor: 'pointer', accentColor: '#5624d0' }}
                    />
                    <label htmlFor="terms" style={{ fontSize: '13px', color: '#4b5563', lineHeight: '1.45' }}>
                        I agree to the{' '}
                        <button
                            type="button"
                            onClick={() => setShowTermsModal(true)}
                            style={{ background: 'none', border: 'none', color: '#5624d0', fontWeight: '600', cursor: 'pointer', padding: 0, textDecoration: 'underline', font: 'inherit' }}
                        >
                            Terms and Conditions {hasAcceptedTerms ? '✓' : ''}
                        </button>{' '}
                        and{' '}
                        <button
                            type="button"
                            onClick={() => setShowPrivacyModal(true)}
                            style={{ background: 'none', border: 'none', color: '#5624d0', fontWeight: '600', cursor: 'pointer', padding: 0, textDecoration: 'underline', font: 'inherit' }}
                        >
                            Privacy Policy {hasAcceptedPrivacy ? '✓' : ''}
                        </button>{' '}
                        governed by <strong style={{ color: '#1f2937' }}>Strint Technologies</strong>.
                    </label>
                </div>

                <button
                    type="submit"
                    style={{ width: '100%', background: '#5624d0', color: '#fff', border: 'none', padding: '12px', borderRadius: '6px', fontWeight: '600', cursor: 'pointer', fontSize: '15px', transition: 'background 0.2s' }}
                >
                    Sign Up
                </button>
            </form>

            <div style={{ textAlign: 'center', marginTop: '20px', fontSize: '13px', color: '#6b7280' }}>
                Already have an account? <Link to="/login" style={{ color: '#5624d0', textDecoration: 'none', fontWeight: '600' }}>Login</Link>
            </div>

            {/* About Us Footer Navigation Link */}
            <div style={{ textAlign: 'center', marginTop: '12px', fontSize: '13px' }}>
                <Link to="/about" style={{ color: '#5624d0', textDecoration: 'none', fontWeight: '600' }}>
                    About Us — Strint Technologies
                </Link>
            </div>

            {/* Terms and Conditions Scroll-Locked Modal Overlay */}
            {showTermsModal && (
                <div style={{ position: 'fixed', top: 0, left: 0, width: '100%', height: '100%', background: 'rgba(0,0,0,0.6)', display: 'flex', justifyContent: 'center', alignItems: 'center', zIndex: 1000, padding: '20px', boxSizing: 'border-box' }}>
                    <div style={{ background: '#fff', width: '100%', maxWidth: '640px', maxHeight: '85vh', display: 'flex', flexDirection: 'column', borderRadius: '10px', boxShadow: '0 20px 25px -5px rgba(0,0,0,0.1), 0 10px 10px -5px rgba(0,0,0,0.04)', overflow: 'hidden' }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '18px 24px', borderBottom: '1px solid #e5e7eb' }}>
                            <h3 style={{ margin: 0, color: '#111827', fontSize: '18px', fontWeight: '700' }}>Strint Technologies — Terms and Conditions</h3>
                            <button
                                onClick={() => setShowTermsModal(false)}
                                style={{ background: 'none', border: 'none', fontSize: '22px', cursor: 'pointer', color: '#6b7280' }}
                            >
                                &times;
                            </button>
                        </div>

                        {/* Scrollable container with scroll listener */}
                        <div
                            onScroll={handleTermsScroll}
                            style={{ padding: '24px', overflowY: 'auto', flex: 1, fontSize: '13px', color: '#4b5563', lineHeight: '1.6' }}
                        >
                            <p style={{ color: '#9ca3af', fontSize: '12px', marginTop: 0 }}>Last Updated: November 17, 2026</p>
                            <p>
                                Welcome to <strong>Ins-Tute</strong>, a peer tutoring and collaborative learning platform operated by <strong>Strint Technologies</strong> ("Company", "we", "us", or "our"). By registering, accessing, or using our platform, you agree to comply with and be bound by the following Terms and Conditions. Please read them carefully before creating an account.
                            </p>

                            <h4 style={{ color: '#1f2937', margin: '14px 0 6px 0' }}>1. Acceptance of Agreement</h4>
                            <p>By checking the "I agree to the Terms and Conditions" box during registration or by accessing the Ins-Tute platform, you acknowledge that you have read, understood, and agree to be bound by these Terms and our Privacy Policy.</p>

                            <h4 style={{ color: '#1f2937', margin: '14px 0 6px 0' }}>2. Platform Description (Ins-Tute)</h4>
                            <p>Ins-Tute is a peer-to-peer tutoring ecosystem designed to connect students with verified student tutors. Strint Technologies provides the underlying software infrastructure, real-time code editing workspaces, credit-based session routing, and email notification systems.</p>

                            <h4 style={{ color: '#1f2937', margin: '14px 0 6px 0' }}>3. User Accounts & Registration</h4>
                            <p>You must maintain the confidentiality of your account credentials. Users applying to become Tutors must undergo verification and approval by platform administrators before receiving session requests.</p>

                            <h4 style={{ color: '#1f2937', margin: '14px 0 6px 0' }}>4. Credit System & Transactions</h4>
                            <p>Ins-Tute operates on a digital credit system. Submitting a session request requires 50 platform credits. Credits utilized for session requests are non-refundable except under explicit administrative review by Strint Technologies.</p>

                            <h4 style={{ color: '#1f2937', margin: '14px 0 6px 0' }}>5. Code of Conduct & Acceptable Use</h4>
                            <p>Users agree not to transmit malicious code, exploits, offensive content, or misrepresent their academic credentials.</p>

                            <h4 style={{ color: '#1f2937', margin: '14px 0 6px 0' }}>6. Intellectual Property Rights</h4>
                            <p>All platform software architecture, UI designs, and documentation remain the exclusive intellectual property of Strint Technologies.</p>

                            <h4 style={{ color: '#1f2937', margin: '14px 0 6px 0' }}>7. Limitation of Liability</h4>
                            <p>Ins-Tute is provided on an "as-is" and "as-available" basis without warranties of uninterrupted service.</p>

                            <h4 style={{ color: '#1f2937', margin: '14px 0 6px 0' }}>8. Contact Information</h4>
                            <div style={{ background: '#f9fafb', padding: '12px 16px', borderRadius: '6px', borderLeft: '3px solid #5624d0', margin: '12px 0' }}>
                                <p style={{ margin: '2px 0' }}><strong>Website:</strong> <a href="https://strinttechnologies.com/" target="_blank" rel="noopener noreferrer" style={{ color: '#5624d0' }}>https://strinttechnologies.com/</a></p>
                                <p style={{ margin: '2px 0' }}><strong>Support Email:</strong> <a href="mailto:hr@strinttechnologies.com" style={{ color: '#5624d0' }}>hr@strinttechnologies.com</a></p>
                            </div>

                            <p style={{ fontStyle: 'italic', color: '#6b7280', marginTop: '16px' }}>
                                * You have reached the end of the Terms and Conditions.
                            </p>
                        </div>

                        <div style={{ padding: '16px 24px', borderTop: '1px solid #e5e7eb', display: 'flex', justifyContent: 'space-between', alignItems: 'center', background: '#f9fafb' }}>
                            <Link to="/terms" target="_blank" style={{ color: '#5624d0', fontSize: '13px', textDecoration: 'underline', fontWeight: '500' }}>
                                View Full Page &rarr;
                            </Link>
                            <button
                                onClick={handleAcceptTermsModal}
                                disabled={!hasScrolledTerms}
                                style={{
                                    background: hasScrolledTerms ? '#5624d0' : '#d1d5db',
                                    color: '#fff',
                                    border: 'none',
                                    padding: '8px 20px',
                                    borderRadius: '6px',
                                    cursor: hasScrolledTerms ? 'pointer' : 'not-allowed',
                                    fontSize: '13px',
                                    fontWeight: '600',
                                    transition: 'background 0.2s'
                                }}
                            >
                                {hasScrolledTerms ? 'Accept & Close' : 'Scroll to Bottom to Accept'}
                            </button>
                        </div>
                    </div>
                </div>
            )}

            {/* Privacy Policy Scroll-Locked Modal Overlay */}
            {showPrivacyModal && (
                <div style={{ position: 'fixed', top: 0, left: 0, width: '100%', height: '100%', background: 'rgba(0,0,0,0.6)', display: 'flex', justifyContent: 'center', alignItems: 'center', zIndex: 1000, padding: '20px', boxSizing: 'border-box' }}>
                    <div style={{ background: '#fff', width: '100%', maxWidth: '640px', maxHeight: '85vh', display: 'flex', flexDirection: 'column', borderRadius: '10px', boxShadow: '0 20px 25px -5px rgba(0,0,0,0.1), 0 10px 10px -5px rgba(0,0,0,0.04)', overflow: 'hidden' }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '18px 24px', borderBottom: '1px solid #e5e7eb' }}>
                            <h3 style={{ margin: 0, color: '#111827', fontSize: '18px', fontWeight: '700' }}>Strint Technologies — Privacy Policy</h3>
                            <button
                                onClick={() => setShowPrivacyModal(false)}
                                style={{ background: 'none', border: 'none', fontSize: '22px', cursor: 'pointer', color: '#6b7280' }}
                            >
                                &times;
                            </button>
                        </div>

                        {/* Scrollable container with scroll listener */}
                        <div
                            onScroll={handlePrivacyScroll}
                            style={{ padding: '24px', overflowY: 'auto', flex: 1, fontSize: '13px', color: '#4b5563', lineHeight: '1.6' }}
                        >
                            <p style={{ color: '#9ca3af', fontSize: '12px', marginTop: 0 }}>Last Updated: November 17, 2026</p>
                            <p>
                                At <strong>Strint Technologies</strong> ("Company", "we", "us", or "our"), we respect your privacy and are committed to protecting the personal data of all users accessing the Ins-Tute peer tutoring application. This Privacy Policy explains our data collection, usage, and safeguarding procedures.
                            </p>

                            <h4 style={{ color: '#1f2937', margin: '14px 0 6px 0' }}>1. Information We Collect</h4>
                            <p>We collect account registration data (name, email, password hash), tutor verification transcripts and subject credentials, session records, and collaborative code edits.</p>

                            <h4 style={{ color: '#1f2937', margin: '14px 0 6px 0' }}>2. How We Use Your Information</h4>
                            <p>Data is utilized strictly to provide peer tutoring services, process digital credit deductions, dispatch email notifications to verified teachers, and monitor platform security.</p>

                            <h4 style={{ color: '#1f2937', margin: '14px 0 6px 0' }}>3. Data Storage & Security</h4>
                            <p>All database records are securely managed with MongoDB and Mongoose. Sensitive email credentials and system keys are encrypted and stored via environment variables.</p>

                            <h4 style={{ color: '#1f2937', margin: '14px 0 6px 0' }}>4. Sharing of Information</h4>
                            <p>Strint Technologies does not sell, trade, or rent personal identification data to third parties. Academic doubt requests are shared with certified tutors matching the requested subject.</p>

                            <h4 style={{ color: '#1f2937', margin: '14px 0 6px 0' }}>5. User Rights & Data Retention</h4>
                            <p>Users have the right to access, update, or request the deletion of their personal profiles by contacting our support team.</p>

                            <h4 style={{ color: '#1f2937', margin: '14px 0 6px 0' }}>6. Contact Information</h4>
                            <div style={{ background: '#f9fafb', padding: '12px 16px', borderRadius: '6px', borderLeft: '3px solid #5624d0', margin: '12px 0' }}>
                                <p style={{ margin: '2px 0' }}><strong>Website:</strong> <a href="https://strinttechnologies.com/" target="_blank" rel="noopener noreferrer" style={{ color: '#5624d0' }}>https://strinttechnologies.com/</a></p>
                                <p style={{ margin: '2px 0' }}><strong>Support Email:</strong> <a href="mailto:hr@strinttechnologies.com" style={{ color: '#5624d0' }}>hr@strinttechnologies.com</a></p>
                            </div>

                            <p style={{ fontStyle: 'italic', color: '#6b7280', marginTop: '16px' }}>
                                * You have reached the end of the Privacy Policy.
                            </p>
                        </div>

                        <div style={{ padding: '16px 24px', borderTop: '1px solid #e5e7eb', display: 'flex', justifyContent: 'space-between', alignItems: 'center', background: '#f9fafb' }}>
                            <Link to="/privacy" target="_blank" style={{ color: '#5624d0', fontSize: '13px', textDecoration: 'underline', fontWeight: '500' }}>
                                View Full Page &rarr;
                            </Link>
                            <button
                                onClick={handleAcceptPrivacyModal}
                                disabled={!hasScrolledPrivacy}
                                style={{
                                    background: hasScrolledPrivacy ? '#5624d0' : '#d1d5db',
                                    color: '#fff',
                                    border: 'none',
                                    padding: '8px 20px',
                                    borderRadius: '6px',
                                    cursor: hasScrolledPrivacy ? 'pointer' : 'not-allowed',
                                    fontSize: '13px',
                                    fontWeight: '600',
                                    transition: 'background 0.2s'
                                }}
                            >
                                {hasScrolledPrivacy ? 'Accept & Close' : 'Scroll to Bottom to Accept'}
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
}
