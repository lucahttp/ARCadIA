import React, { useState, useRef, useEffect } from 'react';

export default function ChatPanel({ messages, onSendMessage, aiReady }) {
    const [input, setInput] = useState('');
    const messagesEndRef = useRef(null);
    const textareaRef = useRef(null);

    // Auto-scroll to bottom
    useEffect(() => {
        messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    }, [messages]);

    // Auto-resize textarea
    useEffect(() => {
        const el = textareaRef.current;
        if (el) {
            el.style.height = 'auto';
            el.style.height = Math.min(el.scrollHeight, 120) + 'px';
        }
    }, [input]);

    const handleSubmit = () => {
        if (!input.trim()) return;
        onSendMessage(input.trim());
        setInput('');
    };

    const handleKeyDown = (e) => {
        if (e.key === 'Enter' && !e.shiftKey) {
            e.preventDefault();
            handleSubmit();
        }
    };

    // Quick action suggestions
    const suggestions = [
        '🎲 Create a dice',
        '📱 Phone stand',
        '⚙️ Gear with 8 teeth',
        '🏠 Simple house',
    ];

    return (
        <div className="chat-panel">
            <div style={{ height: 4, background: 'var(--neo-black)' }}></div>

            <div className="panel-header">
                <h2>
                    <i className="fas fa-robot" style={{ marginRight: 8 }}></i>
                    AI Assistant
                </h2>
                <div className="status-badge" style={{ fontSize: '0.6rem', padding: '2px 8px' }}>
                    <div className={`status-dot ${aiReady ? 'success' : 'loading'}`}></div>
                    {aiReady ? 'Online' : 'Loading'}
                </div>
            </div>

            {/* Messages */}
            <div className="chat-messages">
                {messages.map((msg, i) => (
                    <div key={i} className={`chat-message ${msg.role}`}>
                        <div className="message-label">
                            {msg.role === 'user' ? 'YOU' : 'ARCADIA AI'}
                        </div>
                        <div className="message-bubble">
                            {renderMarkdown(msg.content)}
                            {msg.code && (
                                <div className="code-block">{msg.code}</div>
                            )}
                        </div>
                    </div>
                ))}

                {/* Suggestions (show when few messages) */}
                {messages.length <= 1 && (
                    <div style={{
                        display: 'flex',
                        flexWrap: 'wrap',
                        gap: 6,
                        marginTop: 8,
                    }}>
                        {suggestions.map((s, i) => (
                            <button
                                key={i}
                                className="neo-btn"
                                style={{
                                    fontSize: '0.68rem',
                                    padding: '5px 10px',
                                    background: '#f5f3ff',
                                }}
                                onClick={() => onSendMessage(s.replace(/^.\s/, ''))}
                            >
                                {s}
                            </button>
                        ))}
                    </div>
                )}

                <div ref={messagesEndRef} />
            </div>

            {/* Input Area */}
            <div className="chat-input-area">
                <textarea
                    ref={textareaRef}
                    value={input}
                    onChange={(e) => setInput(e.target.value)}
                    onKeyDown={handleKeyDown}
                    placeholder={aiReady ? 'Describe what you want to create...' : 'AI is loading...'}
                    disabled={!aiReady}
                    rows={1}
                />
                <button
                    className="neo-btn primary"
                    onClick={handleSubmit}
                    disabled={!input.trim() || !aiReady}
                    style={{ flexShrink: 0, padding: '8px 14px' }}
                >
                    <i className="fas fa-paper-plane"></i>
                </button>
            </div>
        </div>
    );
}

// Simple markdown renderer for bold text and bullet lists
function renderMarkdown(text) {
    if (!text) return null;

    const lines = text.split('\n');
    const elements = [];

    lines.forEach((line, i) => {
        // Bold text
        let processed = line.replace(/\*\*(.*?)\*\*/g, '<strong>$1</strong>');

        // Bullet points
        if (line.startsWith('• ') || line.startsWith('- ')) {
            const content = processed.replace(/^[•\-]\s/, '');
            elements.push(
                <div
                    key={i}
                    style={{ paddingLeft: 12, marginTop: 4, fontSize: '0.8rem' }}
                    dangerouslySetInnerHTML={{ __html: '• ' + content }}
                />
            );
        } else if (line.trim() === '') {
            elements.push(<div key={i} style={{ height: 8 }} />);
        } else {
            elements.push(
                <div key={i} dangerouslySetInnerHTML={{ __html: processed }} />
            );
        }
    });

    return <>{elements}</>;
}
