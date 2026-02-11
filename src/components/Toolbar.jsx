import React from 'react';

export default function Toolbar({ onRender, onExport, renderStatus, aiReady }) {
    return (
        <div className="toolbar">
            {/* Logo */}
            <div className="logo">
                <i className="fas fa-cube" style={{ color: 'var(--neo-purple)' }}></i>
                <span>
                    ARC<span className="accent">ad</span>IA
                </span>
                <span className="sub">AI CAD Editor</span>
            </div>

            {/* Spacer */}
            <div style={{ flex: 1 }}></div>

            {/* AI Status */}
            <div className="status-badge">
                <div className={`status-dot ${aiReady ? 'success' : 'loading'}`}></div>
                {aiReady ? 'AI Ready' : 'AI Loading'}
            </div>

            {/* Render Button */}
            <button
                className="toolbar-btn render"
                onClick={onRender}
                disabled={renderStatus === 'rendering'}
            >
                <i className={`fas ${renderStatus === 'rendering' ? 'fa-spinner fa-spin' : 'fa-play'}`}></i>
                {renderStatus === 'rendering' ? 'Rendering...' : 'Render'}
            </button>

            {/* Export Button */}
            <button className="toolbar-btn export" onClick={onExport}>
                <i className="fas fa-download"></i>
                Export .scad
            </button>
        </div>
    );
}
