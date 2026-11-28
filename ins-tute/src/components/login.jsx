import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { API_URL } from '../utils/api';
import './login.css';

export default function Login() {
    const [email, setEmail] = useState('');
    const [password, setPassword] = useState('');
    const navigate = useNavigate();

    const handleSubmit = async (e) => {
        e.preventDefault();

        try {
            const response = await fetch(`${API_URL}/api/login`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ email: email.trim().toLowerCase(), password })
            });

            if (response.ok) {
                const user = await response.json();
                localStorage.setItem('currentUser', JSON.stringify(user));
                if (user.token) {
                    localStorage.setItem('token', user.token);
                }

                if (user.role === 'admin') {
                    navigate('/admin');
                } else {
                    navigate('/home');
                }
            } else {
                const errData = await response.json().catch(() => ({}));
                alert(errData.error || 'Invalid email or password');
            }
        } catch (err) {
            console.error('Login error:', err);
            alert('Server error during login');
        }
    };

    return (
        <div className="login-container">
            <div className="login-card">
                <h2>Log in to your account</h2>
                <form onSubmit={handleSubmit} className="login-form">
                    <div className="input-group">
                        <input
                            type="email"
                            placeholder="Email"
                            value={email}
                            onChange={(e) => setEmail(e.target.value)}
                            required
                        />
                    </div>
                    <div className="input-group">
                        <input
                            type="password"
                            placeholder="Password"
                            value={password}
                            onChange={(e) => setPassword(e.target.value)}
                            required
                        />
                    </div>
                    <button type="submit" className="login-btn">Log in</button>
                </form>
                <div className="login-footer">
                    <p>Don't have an account? <Link to="/signup">Sign up</Link></p>
                    <div style={{ marginTop: '10px' }}>
                        <Link to="/about" style={{ fontSize: '13px', color: '#5624d0', textDecoration: 'none', fontWeight: '600' }}>
                            About Us — Strint Technologies
                        </Link>
                    </div>
                </div>
            </div>
        </div>
    );
}
