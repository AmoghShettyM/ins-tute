import React, { useState, useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import io from 'socket.io-client';
import { authHeader, API_URL, SOCKET_URL } from '../utils/api';
import './home.css';

export default function Home() {
    const [applicationStatus, setApplicationStatus] = useState(null);
    const [myRequests, setMyRequests] = useState([]);
    const [currentUser, setCurrentUser] = useState({});
    const [userCredits, setUserCredits] = useState(1000);
    const [activeNotification, setActiveNotification] = useState(null);
    const navigate = useNavigate();

    useEffect(() => {
        const user = JSON.parse(localStorage.getItem('currentUser')) || {};
        setCurrentUser(user);

        if (!user.email) return;

        // Fetch live user credits from backend
        fetch(`${API_URL}/api/users/credits/${user.email}`, {
            headers: { ...authHeader() }
        })
            .then(res => res.json())
            .then(data => {
                if (data.credits !== undefined) {
                    setUserCredits(data.credits);
                }
            })
            .catch(err => console.error('Error fetching user credits:', err));

        // First fetch applications to check teacher status
        fetch(`${API_URL}/api/applications`, {
            headers: { ...authHeader() }
        })
            .then(res => res.json())
            .then(applications => {
                if (!Array.isArray(applications)) return [];
                const userApp = applications.find(app => app.email && app.email.toLowerCase() === user.email.toLowerCase());
                if (userApp) {
                    setApplicationStatus(userApp.status);
                    if (userApp.status === 'Approved' && user.role !== 'admin') {
                        user.role = 'tutor';
                        localStorage.setItem('currentUser', JSON.stringify(user));
                        setCurrentUser(user);
                    }
                }

                return fetch(`${API_URL}/api/session-requests?email=${encodeURIComponent(user.email)}`, {
                    headers: { ...authHeader() }
                })
                    .then(res => res.json())
                    .catch(() => []);
            })
            .then(allRequests => {
                if (Array.isArray(allRequests)) {
                    setMyRequests(allRequests);
                }
            })
            .catch(err => console.error('Error fetching dashboard data:', err));

        // Socket for real-time notifications
        const socket = io(SOCKET_URL);

        socket.on('session-accepted', (acceptedSession) => {
            if (user.email && acceptedSession.studentEmail && acceptedSession.studentEmail.toLowerCase() === user.email.toLowerCase()) {
                setActiveNotification({
                    type: 'match',
                    message: `🎉 Great news! Your session for "${acceptedSession.subject}" was accepted by tutor ${acceptedSession.tutorName}!`,
                    link: `/workspace/${acceptedSession._id || acceptedSession.id}`,
                    linkText: 'Enter Live Workspace 💻'
                });
                setMyRequests(prev => prev.map(r => (r._id === acceptedSession._id || r.id === acceptedSession._id) ? acceptedSession : r));
            }
        });

        socket.on('new-session-request', (newReq) => {
            // Check if current user is an approved tutor who can help
            fetch(`${API_URL}/api/applications`, {
                headers: { ...authHeader() }
            })
                .then(res => res.json())
                .then(apps => {
                    if (!Array.isArray(apps)) return;
                    const isTutor = apps.some(a => a.status === 'Approved' && a.email && a.email.toLowerCase() === user.email?.toLowerCase());
                    if (isTutor && newReq.studentEmail?.toLowerCase() !== user.email?.toLowerCase()) {
                        setActiveNotification({
                            type: 'info',
                            message: `🔔 New student doubt requested in "${newReq.subject}" by ${newReq.studentName}!`,
                            link: `/tutor`,
                            linkText: 'View in Tutor Feed 🚀'
                        });
                    }
                })
                .catch(() => { });
        });

        return () => {
            socket.disconnect();
        };
    }, []);

    const handleLogout = () => {
        localStorage.removeItem('currentUser');
        localStorage.removeItem('token');
        navigate('/login');
    };

    return (
        <div className="home-container">
            <nav className="home-navbar">
                <div className="nav-brand">Ins-Tute</div>
                <div className="nav-right">
                    <Link to="/about" className="nav-teacher-link" style={{ textDecoration: 'none' }}>About Us</Link>
                    <span className="wallet-badge">🪙 {userCredits} Credits</span>

                    {(!applicationStatus || applicationStatus === 'Rejected' || applicationStatus === 'Revoked') && (
                        <Link to="/verify-teacher" className="nav-teacher-link">Become a Teacher</Link>
                    )}
                    {applicationStatus === 'Pending' && (
                        <span className="status-pill pending">Verification Pending 🔃</span>
                    )}
                    {applicationStatus === 'Approved' && (
                        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                            <span className="status-pill approved">Verified Teacher </span>
                            <Link to="/tutor" className="nav-teacher-link" style={{ fontWeight: 'bold' }}>Tutor Feed </Link>
                        </div>
                    )}
                    <button onClick={handleLogout} style={{ background: 'transparent', border: '1px solid #d1d7dc', padding: '6px 12px', borderRadius: '4px', cursor: 'pointer', fontWeight: 600 }}>Log Out</button>
                </div>
            </nav>

            {/* In-App Live Notification Toast */}
            {activeNotification && (
                <div style={{
                    margin: '16px 32px 0 32px',
                    padding: '12px 20px',
                    borderRadius: '8px',
                    backgroundColor: activeNotification.type === 'match' ? '#d1fae5' : '#ede9fe',
                    border: `1px solid ${activeNotification.type === 'match' ? '#10b981' : '#8b5cf6'}`,
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    boxShadow: '0 2px 4px rgba(0,0,0,0.05)'
                }}>
                    <span style={{ fontWeight: 600, color: activeNotification.type === 'match' ? '#065f46' : '#4c1d95', fontSize: '14px' }}>
                        {activeNotification.message}
                    </span>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                        {activeNotification.link && (
                            <Link to={activeNotification.link} style={{
                                backgroundColor: activeNotification.type === 'match' ? '#10b981' : '#5624d0',
                                color: '#fff',
                                padding: '6px 14px',
                                borderRadius: '4px',
                                textDecoration: 'none',
                                fontWeight: 'bold',
                                fontSize: '13px'
                            }}>
                                {activeNotification.linkText || 'View'}
                            </Link>
                        )}
                        <button onClick={() => setActiveNotification(null)} style={{
                            background: 'transparent',
                            border: 'none',
                            fontSize: '20px',
                            cursor: 'pointer',
                            color: '#6b7280',
                            lineHeight: 1
                        }}>×</button>
                    </div>
                </div>
            )}

            <div className="home-content">
                <div className="hero-banner">
                    <h1>Welcome back, {currentUser.name || 'Learner'}! 👋</h1>
                    <p>Connect with peer tutors in real-time featuring live video, collaborative editors, and instant matchmaking.</p>
                </div>

                <div className="dashboard-grid">
                    <div className="dashboard-card">
                        <h3>Find a Peer Tutor</h3>
                        <p>Request help on specific subjects, match with verified student experts, and launch a workspace. (Cost: 50 Credits)</p>
                        <Link to="/session-request" className="dash-btn primary">Request Session</Link>
                    </div>

                    <div className="dashboard-card">
                        <h3>Teacher Status & Verification</h3>
                        {applicationStatus === 'Approved' ? (
                            <>
                                <p>Your academic records have been approved! You have active teaching privileges and can earn credits by helping peers.</p>
                                <div style={{ display: 'flex', gap: '10px' }}>
                                    <Link to="/tutor" className="dash-btn primary" style={{ backgroundColor: '#198754' }}>
                                        Open Tutor Feed & Matches
                                    </Link>
                                    <Link to="/tutor-dashboard" className="dash-btn primary" style={{ backgroundColor: '#5624d0' }}>
                                        Tutor Dashboard
                                    </Link>
                                </div>
                            </>
                        ) : applicationStatus === 'Pending' ? (
                            <>
                                <p>Your application is currently under review by an administrator.</p>
                                <span className="status-text-info">Status: Under Review</span>
                            </>
                        ) : applicationStatus === 'Rejected' ? (
                            <>
                                <p>Your previous application was not approved. You can update your details and re-apply.</p>
                                <Link to="/verify-teacher" className="dash-btn secondary-link">Re-apply for Verification</Link>
                            </>
                        ) : applicationStatus === 'Revoked' ? (
                            <>
                                <p>Your teaching privileges were revoked. You may submit a new verification request.</p>
                                <Link to="/verify-teacher" className="dash-btn secondary-link">Re-apply for Verification</Link>
                            </>
                        ) : (
                            <>
                                <p>Submit your academic grade transcripts (requires ≥65%) to unlock teaching privileges and earn tokens.</p>
                                <Link to="/verify-teacher" className="dash-btn secondary-link">Go to Verification</Link>
                            </>
                        )}
                    </div>
                </div>

                <div className="sessions-section">
                    <div className="section-header">
                        <h2>Your Tutoring Sessions & Live Workspaces</h2>
                        <span className="session-count">{myRequests.length} Total</span>
                    </div>

                    {myRequests.length === 0 ? (
                        <div className="empty-sessions-card">
                            <p>You haven't participated in any peer tutoring sessions yet.</p>
                            <Link to="/session-request" className="inline-request-link">+ Request Your First Session</Link>
                        </div>
                    ) : (
                        <div className="sessions-list">
                            {myRequests.map((req) => {
                                const requestId = req._id || req.id;
                                return (
                                    <div key={requestId} className="session-card-item">
                                        <div className="session-info">
                                            <div className="session-top-row">
                                                <span className="session-subject">{req.subject}</span>
                                                <span className={`status-pill ${req.status.toLowerCase()}`}>
                                                    {req.status === 'Accepted' ? '🚀 Active Workspace' : req.status}
                                                </span>
                                            </div>
                                            <p className="session-desc">"{req.description}"</p>
                                            <div className="session-meta-row">
                                                <span>Student: <strong>{req.studentName}</strong></span>
                                                {req.tutorName ? (
                                                    <span>Matched Tutor: <strong style={{ color: '#0f5132' }}>{req.tutorName}</strong></span>
                                                ) : req.status === 'Completed' ? (
                                                    <span style={{ color: '#6c757d' }}>Session Completed</span>
                                                ) : (
                                                    <span style={{ color: '#856404' }}>Waiting for tutor match...</span>
                                                )}
                                                <span>Date: {req.createdAt}</span>
                                            </div>
                                        </div>
                                        <div className="session-cta">
                                            <Link
                                                to={`/workspace/${requestId}`}
                                                className="workspace-link-btn"
                                            >
                                                {req.status === 'Completed' ? 'View Workspace Notes' : 'Enter Live Workspace 💻'}
                                            </Link>
                                        </div>
                                    </div>
                                );
                            })}
                        </div>
                    )}
                </div>
            </div>
        </div>
    );
}
