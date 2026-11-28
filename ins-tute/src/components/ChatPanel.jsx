import React, { useState, useEffect, useRef } from 'react';
import io from 'socket.io-client';
import { authHeader, API_URL, SOCKET_URL } from '../utils/api';

const socket = io(SOCKET_URL);

export default function ChatPanel({ sessionId }) {
    const [chatLogs, setChatLogs] = useState([]);
    const [chatMessage, setChatMessage] = useState('');
    const chatEndRef = useRef(null);

    // Fetch initial chat logs from backend and join socket room
    useEffect(() => {
        if (!sessionId) return;

        // Join socket room for this session
        socket.emit('join-room', sessionId);

        // Fetch existing history
        fetch(`${API_URL}/api/chat/${sessionId}`, {
            headers: { ...authHeader() }
        })
            .then(res => res.json())
            .then(data => {
                if (Array.isArray(data)) {
                    setChatLogs(data);
                }
            })
            .catch(err => console.error('Error fetching chat:', err));

        // Listen for real-time incoming messages via socket
        const handleReceiveMessage = (message) => {
            setChatLogs(prev => [...prev, message]);
        };

        socket.on('receive-message', handleReceiveMessage);

        return () => {
            socket.off('receive-message', handleReceiveMessage);
        };
    }, [sessionId]);

    useEffect(() => {
        chatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    }, [chatLogs]);

    // Send chat message via REST API and broadcast via Socket.io
    const handleSendChat = async (e) => {
        e.preventDefault();
        if (!chatMessage.trim() || !sessionId) return;

        const currentUser = JSON.parse(localStorage.getItem('currentUser')) || { name: 'User' };
        const newMsg = {
            sender: currentUser.name || 'User',
            text: chatMessage.trim(),
            time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
        };

        try {
            const response = await fetch(`${API_URL}/api/chat/${sessionId}`, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    ...authHeader()
                },
                body: JSON.stringify(newMsg)
            });

            if (response.ok) {
                const savedMsg = await response.json();
                // Emit real-time message to room via socket
                socket.emit('send-message', { room: sessionId, message: savedMsg });
                // Immediately display in sender's local chat window
                setChatLogs(prev => [...prev, savedMsg]);
                setChatMessage('');
            }
        } catch (err) {
            console.error('Error sending message:', err);
        }
    };

    return (
        <div className="panel-section chat-box">
            <h3>Live Collaboration Chat</h3>
            <div className="chat-messages">
                {chatLogs.length === 0 ? (
                    <p className="no-chat">No messages yet. Say hello!</p>
                ) : (
                    chatLogs.map((msg, idx) => {
                        const msgId = msg._id || idx;
                        return (
                            <div key={msgId} className="chat-msg">
                                <span className="chat-sender">{msg.sender}:</span>
                                <span className="chat-text">{msg.text}</span>
                                <span className="chat-time">{msg.time}</span>
                            </div>
                        );
                    })
                )}
                <div ref={chatEndRef} />
            </div>
            <form onSubmit={handleSendChat} className="chat-form">
                <input
                    type="text"
                    placeholder="Type a message..."
                    value={chatMessage}
                    onChange={(e) => setChatMessage(e.target.value)}
                />
                <button type="submit">Send</button>
            </form>
        </div>
    );
}
