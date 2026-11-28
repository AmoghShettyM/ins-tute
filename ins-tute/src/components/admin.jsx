import React, { useState, useEffect } from 'react';
import { authHeader, API_URL } from '../utils/api';
import './admin.css';

export default function Admin() {
    const [applications, setApplications] = useState([]);

    // Fetch applications from backend API instead of localStorage
    useEffect(() => {
        fetch(`${API_URL}/api/applications`, {
            headers: { ...authHeader() }
        })
            .then(res => res.json())
            .then(data => {
                if (Array.isArray(data)) {
                    setApplications(data);
                } else {
                    console.error('Failed to load applications:', data);
                }
            })
            .catch(err => console.error('Error fetching applications:', err));
    }, []);

    // Update status via backend PATCH request instead of localStorage
    const handleStatusChange = async (id, newStatus) => {
        try {
            const response = await fetch(`${API_URL}/api/applications/${id}`, {
                method: 'PATCH',
                headers: {
                    'Content-Type': 'application/json',
                    ...authHeader(),
                },
                body: JSON.stringify({ status: newStatus }),
            });

            if (response.ok) {
                const updatedApp = await response.json();
                const updatedApps = applications.map(app => {
                    if ((app._id === id) || (app.id === id)) {
                        return { ...app, status: updatedApp.status };
                    }
                    return app;
                });
                setApplications(updatedApps);
            } else {
                console.error('Failed to update status');
            }
        } catch (err) {
            console.error('Error updating status:', err);
        }
    };

    return (
        <div className="admin-container">
            <nav className="admin-navbar">
                <div className="nav-brand">Ins-Tute Admin</div>
                <div className="admin-badge">System Control</div>
            </nav>

            <div className="admin-content">
                <div className="admin-header">
                    <h2>Teacher Verification Applications</h2>
                    <p>Review transcripts, manage teaching permissions, and revoke access for policy violations.</p>
                </div>

                {applications.length === 0 ? (
                    <div className="no-apps">No verification applications found.</div>
                ) : (
                    <div className="applications-list">
                        {applications.map((app) => {
                            const appId = app._id || app.id;
                            return (
                                <div key={appId} className="app-card">
                                    <div className="app-info">
                                        <h3>{app.name} <span>({app.email})</span></h3>
                                        <p><strong>Subjects:</strong> {Array.isArray(app.subjects) ? app.subjects.join(', ') : app.subject}</p>
                                        <p><strong>Score:</strong> <span className="score-highlight">{app.score}%</span></p>

                                        {app.proofFile && (
                                            <p>
                                                <strong>Transcript: </strong>
                                                <a href={app.proofFile} download={app.fileName || 'transcript.pdf'} target="_blank" rel="noreferrer">
                                                    📄 {app.fileName || 'View Document'}
                                                </a>
                                            </p>
                                        )}

                                        <p>
                                            <strong>Status:</strong>{' '}
                                            <span className={`status-tag ${app.status.toLowerCase()}`}>
                                                {app.status}
                                            </span>
                                        </p>
                                    </div>

                                    <div className="app-actions">
                                        {app.status === 'Pending' && (
                                            <>
                                                <button className="action-btn approve" onClick={() => handleStatusChange(appId, 'Approved')}>Approve</button>
                                                <button className="action-btn reject" onClick={() => handleStatusChange(appId, 'Rejected')}>Reject</button>
                                            </>
                                        )}

                                        {app.status === 'Approved' && (
                                            <button className="action-btn revoke" onClick={() => handleStatusChange(appId, 'Revoked')}>
                                                Revoke Verification
                                            </button>
                                        )}

                                        {(app.status === 'Rejected' || app.status === 'Revoked') && (
                                            <>
                                                <button className="action-btn approve" onClick={() => handleStatusChange(appId, 'Approved')}>Re-Approve</button>
                                            </>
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