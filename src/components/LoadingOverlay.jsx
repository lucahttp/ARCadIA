import React from 'react';

export default function LoadingOverlay({ visible, text, subText, progress }) {
    if (!visible) return null;

    return (
        <div className="loading-overlay">
            <div className="spinner"></div>
            <div className="loading-text">{text || 'Loading...'}</div>
            {subText && <div className="loading-sub">{subText}</div>}
            {typeof progress === 'number' && (
                <div className="loading-progress">
                    <div className="bar" style={{ width: `${progress}%` }}></div>
                </div>
            )}
        </div>
    );
}
