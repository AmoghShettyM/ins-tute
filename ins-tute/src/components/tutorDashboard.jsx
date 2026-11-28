import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import io from 'socket.io-client';
import { authHeader, API_URL, SOCKET_URL } from '../utils/api';
import './tutorDashboard.css';

export default function TutorDashboard() {
    const [requests, setRequests] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');
    const [notification, setNotification] = useState('');
    const navigate = useNavigate();

    const currentUser = JSON.parse(localStorage.getItem('currentUser')) || {};

    useEffect(() => {
        if (!currentUser.email) {
            alert('Please log in to access the tutor dashboard.');
            navigate('/login');
            return;
        }

        // Verify teacher status with backend to avoid false lockouts
        fetch(`${API_URL}/api/applications`, {
            headers: { ...authHeader() }
        })
            .then(res => res.json())
            .then(applications => {
                const isApproved = Array.isArray(applications) && applications.some(
                    app => app.status === 'Approved' && app.email && app.email.toLowerCase() === currentUser.email.toLowerCase()
                );

                if (!isApproved && currentUser.role !== 'tutor' && currentUser.role !== 'admin') {
                    alert('Access denied. Tutor verification required.');
                    navigate('/home');
                    return;
                }

                return fetch(`${API_URL}/api/session-requests?role=tutor&email=${encodeURIComponent(currentUser.email)}`, {
                    headers: { ...authHeader() }
                })
                    .then(res => res.json())
                    .then(data => {
                        if (Array.isArray(data)) {
                            setRequests(data);
                        } else {
                            setError('Failed to load session requests.');
                        }
                        setLoading(false);
                    });
            })
            .catch(err => {
                console.error('Error fetching tutor dashboard:', err);
                setError('Server connection error.');
                setLoading(false);
            });

        // Socket for real-time live incoming requests
        const socket = io(SOCKET_URL);

        socket.on('new-session-request', (newReq) => {
            setNotification(`🔔 Incoming doubt: "${newReq.subject}" by ${newReq.studentName}!`);
            setRequests(prev => [newReq, ...prev.filter(r => (r._id || r.id) !== (newReq._id || newReq.id))]);
        });

        socket.on('session-accepted', (acceptedReq) => {
            setRequests(prev => prev.map(r => ((r._id || r.id) === (acceptedReq._id || acceptedReq.id)) ? acceptedReq : r));
        });

        return () => {
            socket.disconnect();
        };
    }, [navigate, currentUser.email, currentUser.role]);

    const handleAcceptSession = async (requestId) => {
        try {
            const response = await fetch(`${API_URL}/api/session-requests/${requestId}`, {
                method: 'PATCH',
                headers: {
                    'Content-Type': 'application/json',
                    ...authHeader()
                },
                body: JSON.stringify({
                    status: 'Accepted',
                    tutorName: currentUser.name || 'Verified Tutor',
                    tutorEmail: currentUser.email,
                    acceptedAt: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
                })
            });

            if (response.ok) {
                alert('Session accepted successfully! Redirecting to workspace...');
                navigate(`/workspace/${requestId}`);
            } else {
                const errData = await response.json();
                alert(errData.error || 'Failed to accept session.');
            }
        } catch (err) {
            console.error('Error accepting session:', err);
            alert('Server error while accepting session.');
        }
    };

    if (loading) {
        return <div className="tutor-loading">Loading tutor dashboard...</div>;
    }

    return (
        <div className="tutor-dashboard-container">
            <div className="tutor-header-row">
                <h2>Tutor Dashboard - Incoming Requests</h2>
                <div style={{ display: 'flex', gap: '10px' }}>
                    <button
                        onClick={() => navigate('/tutor')}
                        className="tutor-back-btn"
                        style={{ background: '#5624d0', color: '#fff' }}
                    >
                        Tutor Feed
                    </button>
                    <button
                        onClick={() => navigate('/home')}
                        className="tutor-back-btn"
                    >
                        Back to Home
                    </button>
                </div>
            </div>

            <p className="tutor-welcome-text">
                Welcome, <strong>{currentUser.name}</strong>. Below are pending student doubts and session requests matching your approved subjects.
            </p>

            {notification && (
                <div style={{ background: '#ecfdf5', border: '1px solid #10b981', color: '#065f46', padding: '10px 16px', borderRadius: '6px', marginBottom: '16px', fontSize: '14px', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <span>{notification}</span>
                    <button onClick={() => setNotification('')} style={{ background: 'transparent', border: 'none', cursor: 'pointer', fontSize: '16px', color: '#065f46' }}>×</button>
                </div>
            )}

            {error && <div className="tutor-error-banner">{error}</div>}

            {requests.length === 0 ? (
                <div className="tutor-empty-state">
                    No pending session requests available at the moment. Check back later!
                </div>
            ) : (
                <div className="tutor-requests-grid">
                    {requests.map(req => {
                        const reqId = req._id || req.id;
                        return (
                            <div key={reqId} className="tutor-request-card">
                                <div className="tutor-card-top">
                                    <div>
                                        <span className="tutor-subject-badge">
                                            {req.subject}
                                        </span>
                                        <h3 className="tutor-student-name">{req.studentName}</h3>
                                        <span className="tutor-date-label">Requested on: {req.createdAt}</span>
                                    </div>
                                    <span className={`tutor-status-badge ${req.status === 'Pending' ? 'status-pending' : 'status-accepted'}`}>
                                        {req.status}
                                    </span>
                                </div>

                                <p className="tutor-description-box">
                                    "{req.description}"
                                </p>

                                <div className="tutor-action-row">
                                    {req.status === 'Pending' ? (
                                        <button
                                            onClick={() => handleAcceptSession(reqId)}
                                            className="tutor-accept-btn"
                                        >
                                            Accept & Open Workspace
                                        </button>
                                    ) : (
                                        <button
                                            onClick={() => navigate(`/workspace/${reqId}`)}
                                            className="tutor-enter-btn"
                                        >
                                            Enter Workspace Room
                                        </button>
                                    )}
                                </div>
                            </div>
                        );
                    })}
                </div>
            )}
        </div>
    );
}
