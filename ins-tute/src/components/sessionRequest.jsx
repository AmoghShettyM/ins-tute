import React, { useState, useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { authHeader, API_URL } from '../utils/api';
import './sessionRequest.css';

export default function SessionRequest() {
    const [subject, setSubject] = useState('');
    const [customSubject, setCustomSubject] = useState('');
    const [description, setDescription] = useState('');
    const [error, setError] = useState('');
    const [success, setSuccess] = useState(false);
    const [userCredits, setUserCredits] = useState(1000);
    const navigate = useNavigate();

    const availableSubjects = [
        'Data Structures & Algorithms',
        'Operating Systems',
        'Database Management Systems',
        'Computer Networks',
        'Software Engineering',
        'Java'
    ];

    useEffect(() => {
        const user = JSON.parse(localStorage.getItem('currentUser')) || {};
        if (user.email) {
            fetch(`${API_URL}/api/users/credits/${user.email}`, {
                headers: { ...authHeader() }
            })
                .then(res => res.json())
                .then(data => {
                    if (data && data.credits !== undefined) {
                        setUserCredits(data.credits);
                    }
                })
                .catch(() => { });
        }
    }, []);

    const handleSubmit = async (e) => {
        e.preventDefault();
        setError('');

        const finalSubject = subject === 'Other' ? customSubject.trim() : subject;

        if (!finalSubject) {
            setError('Please select or specify a subject for the session.');
            return;
        }

        if (!description.trim()) {
            setError('Please provide a short description of what you need help with.');
            return;
        }

        const currentUser = JSON.parse(localStorage.getItem('currentUser'));

        if (!currentUser || !currentUser.email) {
            setError('User session not found. Please log in again.');
            return;
        }

        if (userCredits < 50) {
            setError('Insufficient credits. You need at least 50 credits to request a tutoring session.');
            return;
        }

        const newRequest = {
            studentName: currentUser.name || 'Anonymous Student',
            studentEmail: currentUser.email,
            subject: finalSubject,
            description: description.trim(),
            status: 'Pending',
            createdAt: new Date().toLocaleDateString()
        };

        try {
            const response = await fetch(`${API_URL}/api/session-requests`, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    ...authHeader()
                },
                body: JSON.stringify(newRequest)
            });

            if (response.ok) {
                setSuccess(true);
                setTimeout(() => {
                    navigate('/home');
                }, 1500);
            } else {
                const errData = await response.json().catch(() => ({}));
                setError(errData.error || 'Failed to post session request.');
            }
        } catch (err) {
            console.error('Error posting request:', err);
            setError('Server error while posting request.');
        }
    };

    return (
        <div className="request-container">
            <div className="request-card">
                <div style={{ marginBottom: '16px' }}>
                    <Link to="/home" style={{ color: '#5624d0', textDecoration: 'none', fontWeight: 600, fontSize: '14px' }}>
                        &larr; Back to Dashboard
                    </Link>
                </div>
                <h2>Request a Peer Tutoring Session</h2>
                <p className="request-subtitle">
                    Select a subject and describe your doubt to notify verified subject-matter experts instantly via email.
                </p>

                <div style={{ marginBottom: '16px', fontSize: '14px', color: '#6a6f73', fontWeight: 500 }}>
                    Cost per session: <strong style={{ color: '#1c1d1f' }}>50 Credits</strong> | Your Balance: <strong style={{ color: userCredits < 50 ? '#b32d0f' : '#0f5132' }}>{userCredits} Credits</strong>
                </div>

                {error && <div className="error-banner">{error}</div>}
                {success && (
                    <div className="success-banner">
                        Session request posted successfully! 50 Credits deducted. Verified teachers notified via email. Redirecting...
                    </div>
                )}

                <form onSubmit={handleSubmit} className="request-form">
                    <div className="input-group">
                        <label>Select Subject</label>
                        <select
                            value={subject}
                            onChange={(e) => setSubject(e.target.value)}
                            required
                        >
                            <option value="" disabled>Select your subject</option>
                            {availableSubjects.map((sub) => (
                                <option key={sub} value={sub}>{sub}</option>
                            ))}
                            <option value="Other">Other</option>
                        </select>
                    </div>

                    {subject === 'Other' && (
                        <div className="input-group">
                            <label>Specify Subject</label>
                            <input
                                type="text"
                                placeholder="Enter custom subject name"
                                value={customSubject}
                                onChange={(e) => setCustomSubject(e.target.value)}
                                required
                            />
                        </div>
                    )}

                    <div className="input-group">
                        <label>What do you need help with?</label>
                        <textarea
                            rows="4"
                            placeholder="Briefly describe the concept, bug, or topic you'd like to review..."
                            value={description}
                            onChange={(e) => setDescription(e.target.value)}
                            required
                        />
                    </div>

                    <button type="submit" className="request-btn">Post Session Request</button>
                </form>
            </div>
        </div>
    );
}