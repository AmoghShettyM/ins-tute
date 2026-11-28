import React, { useState, useEffect } from 'react';
import { useParams, Link, useNavigate } from 'react-router-dom';
import io from 'socket.io-client';
import ChatPanel from './ChatPanel';
import CodeEditor from './CodeEditor';
import VideoChat from './Videochat';
import { authHeader, API_URL, SOCKET_URL } from '../utils/api';
import './Workspace.css';

const socket = io(SOCKET_URL);

export default function Workspace() {
    const { id } = useParams();
    const navigate = useNavigate();
    const [session, setSession] = useState(null);
    const [statusMessage, setStatusMessage] = useState('');
    const [currentUser, setCurrentUser] = useState({});

    // Review state variables
    const [showReviewModal, setShowReviewModal] = useState(false);
    const [rating, setRating] = useState(5);
    const [comment, setComment] = useState('');
    const [reviewSubmitted, setReviewSubmitted] = useState(false);

    useEffect(() => {
        const user = JSON.parse(localStorage.getItem('currentUser')) || {};
        setCurrentUser(user);

        if (!id) return;

        socket.emit('join-room', id);

        // Fetch the specific session directly by ID
        fetch(`${API_URL}/api/session-requests/${id}`, {
            headers: { ...authHeader() }
        })
            .then(res => {
                if (!res.ok) throw new Error('Session not found');
                return res.json();
            })
            .then(currentReq => {
                setSession(currentReq);

                // If session is completed, check if review was already given by student
                if (currentReq && currentReq.status === 'Completed' && user.email && currentReq.studentEmail && user.email.toLowerCase() === currentReq.studentEmail.toLowerCase()) {
                    fetch(`${API_URL}/api/reviews/session/${currentReq._id || currentReq.id}`, {
                        headers: { ...authHeader() }
                    })
                        .then(res => res.json())
                        .then(data => {
                            if (!data.exists && !data._id) {
                                setShowReviewModal(true);
                            }
                        })
                        .catch(err => console.error('Error checking review:', err));
                }
            })
            .catch(err => {
                console.error('Error fetching workspace session:', err);
                setSession(null);
            });

        // Listen for real-time session completion event from peer
        const handleSessionCompleted = () => {
            fetch(`${API_URL}/api/session-requests/${id}`, {
                headers: { ...authHeader() }
            })
                .then(res => res.json())
                .then(updated => {
                    setSession(updated);
                    setStatusMessage('Session has been completed by peer.');
                    if (user.email && updated.studentEmail && user.email.toLowerCase() === updated.studentEmail.toLowerCase() && updated.tutorEmail) {
                        setShowReviewModal(true);
                    }
                })
                .catch(err => console.error(err));
        };

        socket.on('session-completed', handleSessionCompleted);

        return () => {
            socket.off('session-completed', handleSessionCompleted);
        };
    }, [id]);

    const handleCompleteSession = async () => {
        if (!session || !session.tutorEmail) return;
        const sessionId = session._id || session.id;

        try {
            const response = await fetch(`${API_URL}/api/session-requests/${sessionId}`, {
                method: 'PATCH',
                headers: {
                    'Content-Type': 'application/json',
                    ...authHeader()
                },
                body: JSON.stringify({ status: 'Completed' })
            });

            if (response.ok) {
                const updated = await response.json();
                setSession(updated);
                setStatusMessage('Session marked as completed! Tutor awarded 50 credits.');

                // Broadcast completion to peer in the room
                socket.emit('session-completed', { room: sessionId });

                // If current user is the student, prompt them with the review modal
                if (currentUser.email && session.studentEmail && currentUser.email.toLowerCase() === session.studentEmail.toLowerCase() && session.tutorEmail) {
                    setShowReviewModal(true);
                } else {
                    setTimeout(() => { navigate('/home'); }, 1500);
                }
            } else {
                const errData = await response.json();
                console.error(errData.error || 'Failed to complete session');
            }
        } catch (err) {
            console.error('Error updating session status:', err);
        }
    };

    const handleReviewSubmit = async (e) => {
        e.preventDefault();
        const sessionId = session._id || session.id;

        try {
            const response = await fetch(`${API_URL}/api/reviews`, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    ...authHeader()
                },
                body: JSON.stringify({
                    sessionId,
                    tutorEmail: session.tutorEmail,
                    studentEmail: currentUser.email,
                    rating,
                    comment
                })
            });

            if (response.ok) {
                setReviewSubmitted(true);
                setTimeout(() => {
                    navigate('/home');
                }, 1500);
            } else {
                const errData = await response.json();
                alert(errData.error || 'Failed to submit review');
            }
        } catch (err) {
            console.error('Error submitting review:', err);
        }
    };

    if (!session) {
        return (
            <div className="workspace-container">
                <div className="error-card">
                    <h2>No Active Session Selected</h2>
                    <Link to="/home" className="back-link">Return to Dashboard</Link>
                </div>
            </div>
        );
    }

    const sessionId = session._id || session.id;
    const isJava = session.subject?.toLowerCase().includes('java');
    const defaultLanguage = isJava ? 'java' : 'c';
    const defaultCode = isJava
        ? `// Collaborative workspace for: ${session.subject}\n// Student issue: ${session.description}\n\npublic class Main {\n    public static void main(String[] args) {\n        System.out.println("Hello from Java workspace!");\n    }\n}`
        : `// Collaborative workspace for: ${session.subject}\n// Student issue: ${session.description}\n\n#include <stdio.h>\n\nint main() {\n    printf("Hello from peer workspace!\\n");\n    return 0;\n}`;

    return (
        <div className="workspace-container">
            <header className="workspace-header">
                <div className="header-left">
                    <Link to="/home" className="workspace-back">&larr; Dashboard</Link>
                    <h2>Workspace: <span className="highlight-subject">{session.subject}</span></h2>
                </div>
                <div className="header-right">
                    <span className={`status-badge ${session.status.toLowerCase()}`}>Status: {session.status}</span>
                    {/* Show 'Complete Session' button if session is not completed and a tutor has accepted/joined */}
                    {session.status !== 'Completed' && session.tutorEmail && (
                        <button className="complete-btn" onClick={handleCompleteSession}>
                            Complete Session
                        </button>
                    )}
                </div>
            </header>

            {statusMessage && <div className="success-banner-top">{statusMessage}</div>}

            <div className="workspace-main">
                {/* Left Sidebar: Video Chat, Participants & Live Chat */}
                <div className="sidebar-panel">
                    {/* WebRTC Video Chat Box */}
                    <VideoChat sessionId={sessionId} />

                    <div className="panel-section issue-box">
                        <h3>Session Participants</h3>
                        <div className="participants-list">
                            <div className="participant-item">
                                <span className="p-role student-role">Student:</span>
                                <span className="p-name">{session.studentName}</span>
                            </div>
                            <div className="participant-item">
                                <span className="p-role tutor-role">Tutor:</span>
                                <span className="p-name">
                                    {session.tutorName ? (
                                        <strong style={{ color: '#0f5132' }}>{session.tutorName}</strong>
                                    ) : session.status === 'Completed' ? (
                                        <span style={{ color: '#6c757d' }}>Session Completed (Unmatched)</span>
                                    ) : (
                                        <span style={{ color: '#856404' }}>Awaiting match...</span>
                                    )}
                                </span>
                            </div>
                        </div>
                        <h4 className="topic-subheading">Problem Statement</h4>
                        <p className="issue-desc">"{session.description}"</p>
                    </div>

                    <ChatPanel sessionId={sessionId} />
                </div>

                {/* Right Area: Monaco Editor & Output Console */}
                <CodeEditor sessionId={sessionId} defaultCode={defaultCode} defaultLanguage={defaultLanguage} />
            </div>

            {/* Review & Rating Modal Pop-up */}
            {showReviewModal && (
                <div className="modal-backdrop">
                    <div className="review-modal-card">
                        <h3>Rate Your Tutoring Experience</h3>
                        <p>How helpful was <strong>{session.tutorName}</strong> with your doubt in {session.subject}?</p>

                        {reviewSubmitted ? (
                            <div className="success-banner">Thank you for your feedback! Redirecting...</div>
                        ) : (
                            <form onSubmit={handleReviewSubmit} className="review-form">
                                <div className="rating-stars">
                                    {[1, 2, 3, 4, 5].map((star) => (
                                        <button
                                            type="button"
                                            key={star}
                                            className={`star-btn ${rating >= star ? 'selected' : ''}`}
                                            onClick={() => setRating(star)}
                                        >
                                            ★
                                        </button>
                                    ))}
                                </div>
                                <div className="input-group">
                                    <textarea
                                        rows="3"
                                        placeholder="Leave a comment or note for the tutor (optional)..."
                                        value={comment}
                                        onChange={(e) => setComment(e.target.value)}
                                    />
                                </div>
                                <div className="modal-actions">
                                    <button type="submit" className="submit-review-btn">Submit Review & Finish</button>
                                    <button type="button" className="skip-review-btn" onClick={() => navigate('/home')}>Skip</button>
                                </div>
                            </form>
                        )}
                    </div>
                </div>
            )}
        </div>
    );
}
