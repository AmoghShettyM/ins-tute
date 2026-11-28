import React, { useState, useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import io from 'socket.io-client';
import { authHeader, API_URL, SOCKET_URL } from '../utils/api';
import './Tutor.css';

export default function Tutor() {
    const [requests, setRequests] = useState([]);
    const [teacherSubjects, setTeacherSubjects] = useState([]);
    const [isAuthorizedTeacher, setIsAuthorizedTeacher] = useState(false);
    const [filter, setFilter] = useState('matched');
    const [currentUser, setCurrentUser] = useState({});
    const [notification, setNotification] = useState('');
    const navigate = useNavigate();

    useEffect(() => {
        const user = JSON.parse(localStorage.getItem('currentUser')) || {};
        setCurrentUser(user);

        // Fetch applications and session requests from backend API
        Promise.all([
            fetch(`${API_URL}/api/applications`, { headers: { ...authHeader() } }).then(res => res.json()),
            fetch(`${API_URL}/api/session-requests?role=tutor&email=${encodeURIComponent(user.email || '')}`, { headers: { ...authHeader() } }).then(res => res.json()).catch(() => [])
        ])
            .then(([applications, allRequests]) => {
                if (Array.isArray(applications)) {
                    const userApp = applications.find(
                        app => app.status === 'Approved' && user.email && app.email && app.email.toLowerCase() === user.email.toLowerCase()
                    );

                    if (userApp) {
                        setIsAuthorizedTeacher(true);
                        const subjects = Array.isArray(userApp.subjects) ? userApp.subjects : [userApp.subject];
                        setTeacherSubjects(subjects);
                    } else {
                        setIsAuthorizedTeacher(false);
                        setTeacherSubjects([]);
                    }
                }

                if (Array.isArray(allRequests)) {
                    setRequests(allRequests);
                }
            })
            .catch(err => console.error('Error fetching tutor feed data:', err));

        // Socket listener for real-time incoming session requests
        const socket = io(SOCKET_URL);

        socket.on('new-session-request', (newReq) => {
            setNotification(`🔔 New student request: ${newReq.subject} by ${newReq.studentName}!`);
            setRequests(prev => [newReq, ...prev.filter(r => (r._id || r.id) !== (newReq._id || newReq.id))]);
        });

        socket.on('session-accepted', (acceptedReq) => {
            setRequests(prev => prev.map(r => ((r._id || r.id) === (acceptedReq._id || acceptedReq.id)) ? acceptedReq : r));
        });

        return () => {
            socket.disconnect();
        };
    }, []);

    const handleAcceptSession = async (requestId) => {
        try {
            // Re-verify authorization with backend before accepting
            const appRes = await fetch(`${API_URL}/api/applications`, { headers: { ...authHeader() } });
            const applications = await appRes.json();
            const userApp = Array.isArray(applications) && applications.find(
                app => app.status === 'Approved' && currentUser.email && app.email && app.email.toLowerCase() === currentUser.email.toLowerCase()
            );

            if (!userApp) {
                alert('Access Denied: Your teacher application has been revoked or is not approved.');
                navigate('/home');
                return;
            }

            const updateData = {
                status: 'Accepted',
                tutorName: currentUser.name || 'Verified Tutor',
                tutorEmail: currentUser.email || 'tutor@ins-tute.com',
                acceptedAt: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
            };

            const response = await fetch(`${API_URL}/api/session-requests/${requestId}`, {
                method: 'PATCH',
                headers: {
                    'Content-Type': 'application/json',
                    ...authHeader()
                },
                body: JSON.stringify(updateData)
            });

            if (response.ok) {
                const updatedReq = await response.json();
                setRequests(prev => prev.map(req => (req._id === requestId || req.id === requestId) ? updatedReq : req));
                navigate(`/workspace/${requestId}`);
            } else {
                alert('Failed to accept session');
            }
        } catch (err) {
            console.error('Error accepting session:', err);
        }
    };

    const isPendingOrOpen = (req) => req.status === 'Pending' || req.status === 'Open';

    const filteredRequests = requests.filter(req => {
        const isMatch = teacherSubjects.length === 0 || teacherSubjects.includes(req.subject);
        if (filter === 'matched') return isMatch;
        if (filter === 'open') return isPendingOrOpen(req);
        return true;
    });

    if (!isAuthorizedTeacher) {
        return (
            <div className="feed-container">
                <div className="feed-card" style={{ textAlign: 'center', padding: '40px' }}>
                    <h2>Access Denied</h2>
                    <p style={{ color: '#6a6f73', margin: '16px 0' }}>
                        Your teacher account is either unapproved or has been revoked by the administrator.
                    </p>
                    <Link to="/home" className="back-link" style={{ color: '#5624d0', fontWeight: 'bold' }}>
                        &larr; Return to Dashboard
                    </Link>
                </div>
            </div>
        );
    }

    return (
        <div className="feed-container">
            <div className="feed-card">
                <div style={{ marginBottom: '16px', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <Link to="/home" style={{ color: '#5624d0', textDecoration: 'none', fontWeight: 600, fontSize: '14px' }}>
                        &larr; Back to Dashboard
                    </Link>
                    <Link to="/tutor-dashboard" style={{ color: '#10b981', textDecoration: 'none', fontWeight: 600, fontSize: '14px' }}>
                        Switch to Grid Dashboard &rarr;
                    </Link>
                </div>
                <h2>Peer Tutor Feed & Matchmaking</h2>
                <p className="feed-subtitle">
                    Student requests tailored to your allowed subjects. Accept a request to enter the live workspace together.
                </p>

                {notification && (
                    <div style={{ background: '#ecfdf5', border: '1px solid #10b981', color: '#065f46', padding: '10px 16px', borderRadius: '6px', marginBottom: '16px', fontSize: '14px', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                        <span>{notification}</span>
                        <button onClick={() => setNotification('')} style={{ background: 'transparent', border: 'none', cursor: 'pointer', fontSize: '16px', color: '#065f46' }}>×</button>
                    </div>
                )}

                {teacherSubjects.length > 0 && (
                    <div className="certified-badge-box">
                        <span className="certified-label">Your allowed Subjects:</span>
                        <div className="subject-tags">
                            {teacherSubjects.map((sub, i) => (
                                <span key={i} className="subject-pill">{sub}</span>
                            ))}
                        </div>
                    </div>
                )}

                <div className="filter-tab-bar">
                    <button
                        className={`filter-tab ${filter === 'matched' ? 'active' : ''}`}
                        onClick={() => setFilter('matched')}
                    >
                        Matched to My Subjects ({requests.filter(r => teacherSubjects.length === 0 || teacherSubjects.includes(r.subject)).length})
                    </button>
                    <button
                        className={`filter-tab ${filter === 'open' ? 'active' : ''}`}
                        onClick={() => setFilter('open')}
                    >
                        Open Requests ({requests.filter(isPendingOrOpen).length})
                    </button>
                    <button
                        className={`filter-tab ${filter === 'all' ? 'active' : ''}`}
                        onClick={() => setFilter('all')}
                    >
                        All Requests ({requests.length})
                    </button>
                </div>

                {filteredRequests.length === 0 ? (
                    <div className="no-requests">
                        No requests found in this category.
                    </div>
                ) : (
                    <div className="requests-list">
                        {filteredRequests.map((req) => {
                            const reqId = req._id || req.id;
                            const isMatch = teacherSubjects.length === 0 || teacherSubjects.includes(req.subject);
                            const isOpen = isPendingOrOpen(req);
                            return (
                                <div key={reqId} className={`request-item ${!isOpen ? 'resolved' : ''} ${isMatch ? 'match-highlight' : ''}`}>
                                    <div className="request-details">
                                        <div className="req-header-row">
                                            <span className="req-subject">{req.subject}</span>
                                            {isMatch && <span className="match-tag"> Certified Match Found </span>}
                                            <span className={`req-status ${req.status.toLowerCase()}`}>{req.status}</span>
                                        </div>
                                        <p className="req-desc">"{req.description}"</p>
                                        <div className="req-meta">
                                            <span>Student: <strong>{req.studentName}</strong></span>
                                            <span>Date: {req.createdAt}</span>
                                            {req.tutorName && <span>Tutor: <strong>{req.tutorName}</strong></span>}
                                        </div>
                                    </div>

                                    <div className="request-action">
                                        {isOpen ? (
                                            <button
                                                className="accept-btn"
                                                onClick={() => handleAcceptSession(reqId)}
                                            >
                                                Accept Session & Launch
                                            </button>
                                        ) : (
                                            <button
                                                className="workspace-btn"
                                                onClick={() => navigate(`/workspace/${reqId}`)}
                                            >
                                                Enter Workspace
                                            </button>
                                        )}
                                    </div>
                                </div>
                            );
                        })}
                    </div>
                )}
            </div>
        </div>
    );
}
