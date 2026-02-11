import React, { useRef, useEffect, useState } from 'react';

// Simple 3D preview using Three.js-like rendering via canvas
// This will be replaced with model-viewer once OpenSCAD WASM generates glTF
export default function ViewerPanel({ modelUrl, status, source }) {
    const canvasRef = useRef(null);
    const [rotation, setRotation] = useState({ x: -25, y: 35 });
    const [isDragging, setIsDragging] = useState(false);
    const lastPos = useRef({ x: 0, y: 0 });

    // Simple wireframe cube preview
    useEffect(() => {
        const canvas = canvasRef.current;
        if (!canvas) return;

        const ctx = canvas.getContext('2d');
        const rect = canvas.getBoundingClientRect();
        canvas.width = rect.width * window.devicePixelRatio;
        canvas.height = rect.height * window.devicePixelRatio;
        ctx.scale(window.devicePixelRatio, window.devicePixelRatio);

        const w = rect.width;
        const h = rect.height;
        const cx = w / 2;
        const cy = h / 2;

        // Background grid
        ctx.fillStyle = '#f8fafc';
        ctx.fillRect(0, 0, w, h);

        // Grid
        ctx.strokeStyle = 'rgba(0, 0, 0, 0.06)';
        ctx.lineWidth = 1;
        const gridSize = 30;
        for (let x = 0; x <= w; x += gridSize) {
            ctx.beginPath();
            ctx.moveTo(x, 0);
            ctx.lineTo(x, h);
            ctx.stroke();
        }
        for (let y = 0; y <= h; y += gridSize) {
            ctx.beginPath();
            ctx.moveTo(0, y);
            ctx.lineTo(w, y);
            ctx.stroke();
        }

        // Axes
        const axLen = 60;
        const rad = (deg) => (deg * Math.PI) / 180;
        const rx = rad(rotation.x);
        const ry = rad(rotation.y);

        // Simple 3D to 2D projection
        const project = (x, y, z) => {
            // Rotate around Y
            const x1 = x * Math.cos(ry) - z * Math.sin(ry);
            const z1 = x * Math.sin(ry) + z * Math.cos(ry);
            // Rotate around X
            const y1 = y * Math.cos(rx) - z1 * Math.sin(rx);
            const z2 = y * Math.sin(rx) + z1 * Math.cos(rx);
            return { x: cx + x1, y: cy - y1 };
        };

        // Draw axes
        const origin = project(0, 0, 0);
        const xAxis = project(axLen, 0, 0);
        const yAxis = project(0, axLen, 0);
        const zAxis = project(0, 0, axLen);

        // X axis (red)
        ctx.strokeStyle = '#ef4444';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(origin.x, origin.y);
        ctx.lineTo(xAxis.x, xAxis.y);
        ctx.stroke();
        ctx.fillStyle = '#ef4444';
        ctx.font = "bold 12px 'Fira Code'";
        ctx.fillText('X', xAxis.x + 5, xAxis.y + 5);

        // Y axis (green)
        ctx.strokeStyle = '#22c55e';
        ctx.beginPath();
        ctx.moveTo(origin.x, origin.y);
        ctx.lineTo(yAxis.x, yAxis.y);
        ctx.stroke();
        ctx.fillStyle = '#22c55e';
        ctx.fillText('Y', yAxis.x + 5, yAxis.y - 5);

        // Z axis (blue)
        ctx.strokeStyle = '#3b82f6';
        ctx.beginPath();
        ctx.moveTo(origin.x, origin.y);
        ctx.lineTo(zAxis.x, zAxis.y);
        ctx.stroke();
        ctx.fillStyle = '#3b82f6';
        ctx.fillText('Z', zAxis.x + 5, zAxis.y + 5);

        // Draw a wireframe cube (placeholder for actual model)
        const s = 50;
        const vertices = [
            [-s, -s, -s], [s, -s, -s], [s, s, -s], [-s, s, -s],
            [-s, -s, s], [s, -s, s], [s, s, s], [-s, s, s],
        ];

        const edges = [
            [0, 1], [1, 2], [2, 3], [3, 0],
            [4, 5], [5, 6], [6, 7], [7, 4],
            [0, 4], [1, 5], [2, 6], [3, 7],
        ];

        const projected = vertices.map(([x, y, z]) => project(x, y, z));

        // Fill faces with semi-transparent colors
        const faces = [
            { verts: [0, 1, 2, 3], color: 'rgba(167, 139, 250, 0.15)' },
            { verts: [4, 5, 6, 7], color: 'rgba(167, 139, 250, 0.1)' },
            { verts: [0, 1, 5, 4], color: 'rgba(96, 165, 250, 0.12)' },
            { verts: [2, 3, 7, 6], color: 'rgba(96, 165, 250, 0.12)' },
            { verts: [0, 3, 7, 4], color: 'rgba(74, 222, 128, 0.1)' },
            { verts: [1, 2, 6, 5], color: 'rgba(74, 222, 128, 0.1)' },
        ];

        faces.forEach(({ verts, color }) => {
            ctx.fillStyle = color;
            ctx.beginPath();
            ctx.moveTo(projected[verts[0]].x, projected[verts[0]].y);
            for (let i = 1; i < verts.length; i++) {
                ctx.lineTo(projected[verts[i]].x, projected[verts[i]].y);
            }
            ctx.closePath();
            ctx.fill();
        });

        // Draw edges
        ctx.strokeStyle = '#1a1a1a';
        ctx.lineWidth = 2;
        edges.forEach(([a, b]) => {
            ctx.beginPath();
            ctx.moveTo(projected[a].x, projected[a].y);
            ctx.lineTo(projected[b].x, projected[b].y);
            ctx.stroke();
        });

        // Draw vertices
        projected.forEach((p) => {
            ctx.fillStyle = '#1a1a1a';
            ctx.beginPath();
            ctx.arc(p.x, p.y, 3, 0, Math.PI * 2);
            ctx.fill();
        });

        // Status overlay text
        if (status === 'rendering') {
            ctx.fillStyle = 'rgba(0,0,0,0.6)';
            ctx.fillRect(w / 2 - 80, h - 40, 160, 28);
            ctx.fillStyle = '#4ade80';
            ctx.font = "bold 13px 'Fira Code'";
            ctx.textAlign = 'center';
            ctx.fillText('RENDERING...', w / 2, h - 22);
            ctx.textAlign = 'start';
        }
    }, [rotation, status]);

    // Mouse drag for rotation
    const handleMouseDown = (e) => {
        setIsDragging(true);
        lastPos.current = { x: e.clientX, y: e.clientY };
    };

    const handleMouseMove = (e) => {
        if (!isDragging) return;
        const dx = e.clientX - lastPos.current.x;
        const dy = e.clientY - lastPos.current.y;
        setRotation((prev) => ({
            x: Math.max(-89, Math.min(89, prev.x + dy * 0.5)),
            y: prev.y + dx * 0.5,
        }));
        lastPos.current = { x: e.clientX, y: e.clientY };
    };

    const handleMouseUp = () => setIsDragging(false);

    return (
        <div className="viewer-panel">
            <div style={{ height: 4, background: 'var(--neo-black)' }}></div>

            <div className="panel-header">
                <h2>
                    <i className="fas fa-cube" style={{ marginRight: 8 }}></i>
                    3D Viewer
                </h2>
                <div className="status-badge" style={{ fontSize: '0.6rem', padding: '2px 8px' }}>
                    <div className={`status-dot ${status}`}></div>
                    {status.toUpperCase()}
                </div>
            </div>

            <div className="viewer-container">
                <canvas
                    ref={canvasRef}
                    style={{ width: '100%', height: '100%', cursor: isDragging ? 'grabbing' : 'grab' }}
                    onMouseDown={handleMouseDown}
                    onMouseMove={handleMouseMove}
                    onMouseUp={handleMouseUp}
                    onMouseLeave={handleMouseUp}
                />
            </div>

            {/* Viewer Footer */}
            <div style={{
                padding: '6px 12px',
                borderTop: 'var(--border-thin)',
                background: '#f8fafc',
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                fontSize: '0.65rem',
                fontFamily: 'var(--font-mono)',
                color: 'var(--neo-gray)',
                flexShrink: 0,
            }}>
                <span><i className="fas fa-mouse-pointer" style={{ marginRight: 4 }}></i> Drag to rotate</span>
                <span>Preview Mode</span>
            </div>
        </div>
    );
}
