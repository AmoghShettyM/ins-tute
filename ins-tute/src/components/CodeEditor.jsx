import React, { useState, useEffect, useRef } from 'react';
import Editor from '@monaco-editor/react';
import io from 'socket.io-client';
import { authHeader, API_URL, SOCKET_URL } from '../utils/api';
import './CodeEditor.css';

const socket = io(SOCKET_URL);

const LANGUAGE_CONFIG = {
    c: { label: 'C (GCC)', id: 50, monaco: 'c' },
    cpp: { label: 'C++ (G++)', id: 54, monaco: 'cpp' },
    python: { label: 'Python', id: 71, monaco: 'python' },
    javascript: { label: 'JavaScript', id: 63, monaco: 'javascript' },
    java: { label: 'Java', id: 62, monaco: 'java' },
    sql: { label: 'SQL', id: 82, monaco: 'sql' },
    csharp: { label: 'C#', id: 51, monaco: 'csharp' },
    php: { label: 'PHP', id: 68, monaco: 'php' },
    go: { label: 'Go', id: 60, monaco: 'go' },
    rust: { label: 'Rust', id: 73, monaco: 'rust' }
};

export default function CodeEditor({ sessionId, defaultCode, defaultLanguage = 'c' }) {
    const [code, setCode] = useState('');
    const [language, setLanguage] = useState(defaultLanguage);
    const [stdin, setStdin] = useState('');
    const [showStdin, setShowStdin] = useState(false);
    const [output, setOutput] = useState('');
    const [isRunning, setIsRunning] = useState(false);

    const isRemoteUpdate = useRef(false);

    // Fetch initial code and listen to socket room for real-time collaboration
    useEffect(() => {
        if (!sessionId) return;

        socket.emit('join-room', sessionId);

        fetch(`${API_URL}/api/workspace/code/${sessionId}`, {
            headers: { ...authHeader() }
        })
            .then(res => res.json())
            .then(data => {
                if (data && data.code) {
                    setCode(data.code);
                    if (data.language) setLanguage(data.language);
                } else {
                    setCode(defaultCode || '');
                    setLanguage(defaultLanguage);
                }
            })
            .catch(err => {
                console.error('Error fetching code:', err);
                setCode(defaultCode || '');
                setLanguage(defaultLanguage);
            });

        const handleCodeChangeSocket = (remoteCode) => {
            isRemoteUpdate.current = true;
            setCode(remoteCode);
        };

        const handleLanguageChangeSocket = (remoteLanguage) => {
            setLanguage(remoteLanguage);
        };

        socket.on('code-change', handleCodeChangeSocket);
        socket.on('language-change', handleLanguageChangeSocket);

        return () => {
            socket.off('code-change', handleCodeChangeSocket);
            socket.off('language-change', handleLanguageChangeSocket);
        };
    }, [sessionId, defaultCode, defaultLanguage]);

    // Save code changes to backend API and broadcast via Socket
    const handleCodeChange = async (value) => {
        const val = value || '';
        setCode(val);

        if (!sessionId) return;

        if (isRemoteUpdate.current) {
            isRemoteUpdate.current = false;
            return;
        }

        // Emit real-time code change to peer in room
        socket.emit('code-change', { room: sessionId, code: val });

        try {
            await fetch(`${API_URL}/api/workspace/code/${sessionId}`, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    ...authHeader()
                },
                body: JSON.stringify({ code: val, language })
            });
        } catch (err) {
            console.error('Error saving code:', err);
        }
    };

    const handleLanguageChange = async (newLang) => {
        setLanguage(newLang);
        if (!sessionId) return;

        // Emit real-time language change to peer in room
        socket.emit('language-change', { room: sessionId, language: newLang });

        try {
            await fetch(`${API_URL}/api/workspace/code/${sessionId}`, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    ...authHeader()
                },
                body: JSON.stringify({ code, language: newLang })
            });
        } catch (err) {
            console.error('Error saving language:', err);
        }
    };

    const handleRunCode = async () => {
        setIsRunning(true);
        setOutput('Compiling and executing code via backend proxy...');

        const langId = LANGUAGE_CONFIG[language]?.id || 50;

        try {
            const res = await fetch(`${API_URL}/api/execute-code`, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    ...authHeader()
                },
                body: JSON.stringify({
                    source_code: code,
                    language_id: langId,
                    stdin: stdin || ''
                })
            });

            if (res.status === 401) {
                setOutput('Authentication Required (401): Please log in to run code.');
                return;
            }
            if (res.status === 403) {
                setOutput('Access Denied (403): You do not have permission to execute code.');
                return;
            }
            if (res.status === 429) {
                setOutput('Rate Limit Exceeded (429): Maximum 15 code executions per 5 minutes. Please wait before retrying.');
                return;
            }

            if (!res.ok) {
                const errData = await res.json().catch(() => ({}));
                throw new Error(errData.error || `HTTP error! Status: ${res.status}`);
            }

            const data = await res.json();

            const stdout = data.stdout;
            const stderr = data.stderr;
            const compileOutput = data.compile_output;

            if (stdout) {
                setOutput(stdout);
            } else if (stderr) {
                setOutput(`Runtime Error:\n${stderr}`);
            } else if (compileOutput) {
                setOutput(`Compilation Error:\n${compileOutput}`);
            } else if (data.status?.description) {
                setOutput(`Status: ${data.status.description}`);
            } else {
                setOutput('Code executed successfully with no output.');
            }
        } catch (err) {
            setOutput(`Execution Error: ${err.message}`);
        } finally {
            setIsRunning(false);
        }
    };

    return (
        <div className="editor-panel">
            <div className="editor-header">
                <div className="editor-title-group">
                    <span>Monaco Editor (VS Code Engine)</span>
                    <select
                        className="language-select"
                        value={language}
                        onChange={(e) => handleLanguageChange(e.target.value)}
                    >
                        {Object.entries(LANGUAGE_CONFIG).map(([key, item]) => (
                            <option key={key} value={key}>{item.label}</option>
                        ))}
                    </select>
                </div>
                <div className="editor-actions">
                    <button
                        className={`stdin-toggle-btn ${showStdin ? 'active' : ''}`}
                        onClick={() => setShowStdin(!showStdin)}
                    >
                        {showStdin ? 'Hide Input' : '⌨️ Custom Input (stdin)'}
                    </button>
                    <button className="run-btn" onClick={handleRunCode} disabled={isRunning}>
                        {isRunning ? 'Running...' : '▶ Run Code'}
                    </button>
                </div>
            </div>

            <div className="monaco-wrapper">
                <Editor
                    height="100%"
                    language={LANGUAGE_CONFIG[language]?.monaco || 'c'}
                    theme="vs-dark"
                    value={code}
                    onChange={handleCodeChange}
                    options={{ selectOnLineNumbers: true, minimap: { enabled: true }, fontSize: 14, automaticLayout: true }}
                />
            </div>

            {showStdin && (
                <div className="stdin-container">
                    <div className="stdin-label">Standard Input (stdin):</div>
                    <textarea
                        className="stdin-textarea"
                        value={stdin}
                        onChange={(e) => setStdin(e.target.value)}
                        placeholder="Enter inputs separated by spaces or newlines..."
                    />
                </div>
            )}

            <div className="console-panel">
                <div className="console-header">
                    <span>Console Output</span>
                    {output && <button className="clear-btn" onClick={() => setOutput('')}>Clear</button>}
                </div>
                <pre className="console-output">
                    {output || '// Click "Run Code" above to compile & run...'}
                </pre>
            </div>
        </div>
    );
}
