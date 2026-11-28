import React, { useState, useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { authHeader, API_URL } from '../utils/api';
import './TeacherVerify.css';

export default function TeacherVerify() {
    const [name, setName] = useState('');
    const [email, setEmail] = useState('');
    const [selectedSubjects, setSelectedSubjects] = useState([]);
    const [customSubject, setCustomSubject] = useState('');
    const [score, setScore] = useState('');
    const [proofFile, setProofFile] = useState('');
    const [fileName, setFileName] = useState('');
    const [error, setError] = useState('');
    const [success, setSuccess] = useState(false);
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
        if (user.name) setName(user.name);
        if (user.email) setEmail(user.email);
    }, []);

    const handleCheckboxChange = (subject) => {
        if (selectedSubjects.includes(subject)) {
            setSelectedSubjects(selectedSubjects.filter(s => s !== subject));
        } else {
            setSelectedSubjects([...selectedSubjects, subject]);
        }
    };

    const handleFileChange = (e) => {
        const file = e.target.files[0];
        if (file) {
            setFileName(file.name);
            const reader = new FileReader();
            reader.onloadend = () => {
                setProofFile(reader.result);
            };
            reader.readAsDataURL(file);
        }
    };

    const handleSubmit = async (e) => {
        e.preventDefault();
        setError('');

        let finalSubjects = [...selectedSubjects];
        if (customSubject.trim()) {
            finalSubjects.push(customSubject.trim());
        }

        if (finalSubjects.length === 0) {
            setError('Please select or specify at least one subject.');
            return;
        }

        const numericScore = parseFloat(score);

        if (numericScore < 65) {
            setError('You must have achieved at least 65% in these subjects to apply as a teacher.');
            return;
        }

        if (numericScore > 100) {
            setError('Please enter a valid percentage between 0 and 100.');
            return;
        }

        if (!proofFile) {
            setError('Please upload your grade transcript file.');
            return;
        }

        const newApp = {
            name: name.trim(),
            email: email.trim().toLowerCase(),
            subjects: finalSubjects,
            score: numericScore,
            proofFile,
            fileName,
            status: 'Pending'
        };

        try {
            const response = await fetch(`${API_URL}/api/applications`, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    ...authHeader()
                },
                body: JSON.stringify(newApp)
            });

            if (response.ok) {
                setSuccess(true);
                setTimeout(() => {
                    navigate('/home');
                }, 1500);
            } else {
                const data = await response.json().catch(() => ({}));
                setError(data.error || 'Failed to submit application.');
            }
        } catch (err) {
            console.error('Error submitting application:', err);
            setError('Server error during submission.');
        }
    };

    return (
        <div className="verify-container">
            <div className="verify-card">
                <div style={{ marginBottom: '16px' }}>
                    <Link to="/home" style={{ color: '#5624d0', textDecoration: 'none', fontWeight: 600, fontSize: '14px' }}>
                        &larr; Back to Dashboard
                    </Link>
                </div>
                <h2>Teacher Verification Portal</h2>
                <p className="verify-subtitle">
                    Select your proficient subjects and upload your academic record file for manual admin review. Requires a minimum score of 65%.
                </p>

                {error && <div className="error-banner">{error}</div>}
                {success && (
                    <div className="success-banner">
                        Application submitted successfully! Redirecting to dashboard...
                    </div>
                )}

                <form onSubmit={handleSubmit} className="verify-form">
                    <div className="input-group">
                        <label>Full Name</label>
                        <input
                            type="text"
                            placeholder="Enter your full name"
                            value={name}
                            onChange={(e) => setName(e.target.value)}
                            required
                        />
                    </div>

                    <div className="input-group">
                        <label>Email Address</label>
                        <input
                            type="email"
                            placeholder="Enter your email address"
                            value={email}
                            onChange={(e) => setEmail(e.target.value)}
                            required
                        />
                    </div>

                    <div className="input-group">
                        <label>Select Subjects (Choose all that apply)</label>
                        <div className="checkbox-group">
                            {availableSubjects.map((sub) => (
                                <label key={sub} className="checkbox-label">
                                    <input
                                        type="checkbox"
                                        checked={selectedSubjects.includes(sub)}
                                        onChange={() => handleCheckboxChange(sub)}
                                    />
                                    <span>{sub}</span>
                                </label>
                            ))}
                        </div>
                    </div>

                    <div className="input-group">
                        <label>Other Subject (Optional)</label>
                        <input
                            type="text"
                            placeholder="Enter any other custom subject name"
                            value={customSubject}
                            onChange={(e) => setCustomSubject(e.target.value)}
                        />
                    </div>

                    <div className="input-group">
                        <label>Academic Score (%)</label>
                        <input
                            type="number"
                            placeholder="Your score"
                            value={score}
                            onChange={(e) => setScore(e.target.value)}
                            min="0"
                            max="100"
                            required
                        />
                    </div>

                    <div className="input-group">
                        <label>Upload Certificate PDF or Image Supported</label>
                        <input
                            type="file"
                            accept=".pdf,image/*"
                            onChange={handleFileChange}
                            required
                        />
                        {fileName && <span className="file-name-hint">Selected: {fileName}</span>}
                    </div>

                    <button type="submit" className="verify-btn">Submit for Review</button>
                </form>
            </div>
        </div>
    );
}
