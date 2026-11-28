import React from 'react';
import { useNavigate } from 'react-router-dom';
import './aboutUs.css';

export default function AboutUs() {
    const navigate = useNavigate();

    const handleBack = () => {
        const user = localStorage.getItem('currentUser');
        if (user) {
            navigate('/home');
        } else {
            navigate('/');
        }
    };

    return (
        <div className="about-page">
            <nav className="about-navbar">
                <div className="about-brand">
                    <span className="about-brand-title">Ins-Tute</span>
                    <span className="about-brand-badge">Strint Technologies</span>
                </div>
                <button onClick={handleBack} className="about-back-btn">
                    &larr; Back to Portal
                </button>
            </nav>

            <main className="about-main-wrapper">
                <div className="about-hero-split">
                    {/* Left Column */}
                    <div className="about-left-col">
                        <div className="about-eyebrow">
                            ABOUT STRINT / THE PARENT COMPANY
                        </div>
                        <h1 className="about-headline">
                            Connected by<br />
                            ambition.<br />
                            Built for possibility.
                        </h1>
                        <div className="about-red-line"></div>
                        <div className="about-sub-tagline">
                            LEARN | BUILD | GROW
                        </div>
                    </div>

                    {/* Right Column */}
                    <div className="about-right-col">
                        <p className="about-lead-text">
                            <strong>STRINT TECHNOLOGIES</strong> is an AI-powered ecosystem for technology, education, employment &amp; entrepreneurship.
                        </p>
                        <p className="about-desc-text">
                            We bring software services, AI solutions and a connected family of brands together to help people and organizations move forward.
                        </p>
                        <div>
                            <a
                                href="https://strinttechnologies.com/"
                                target="_blank"
                                rel="noopener noreferrer"
                                className="about-ecosystem-btn"
                            >
                                Explore our ecosystem;
                            </a>
                        </div>
                    </div>
                </div>

                <div className="about-footer-info">
                    <div className="about-footer-left">
                        <strong>Ins-Tute</strong> is an intelligent peer-tutoring initiative powered by <strong>Strint Technologies</strong>.
                    </div>
                    <div className="about-footer-links">
                        <a href="https://strinttechnologies.com/" target="_blank" rel="noopener noreferrer">
                            Website: strinttechnologies.com
                        </a>
                        <a href="mailto:hr@strinttechnologies.com">
                            Support: hr@strinttechnologies.com
                        </a>
                    </div>
                </div>
            </main>
        </div>
    );
}
