import React, { useState, useCallback, useRef, useEffect } from 'react';
import Toolbar from './Toolbar.jsx';
import EditorPanel from './EditorPanel.jsx';
import ViewerPanel from './ViewerPanel.jsx';
import ChatPanel from './ChatPanel.jsx';
import LoadingOverlay from './LoadingOverlay.jsx';

const DEFAULT_SCAD = `// Welcome to ARCadIA — AI-Powered CAD Editor
// Type a description in the chat, or edit OpenSCAD code here.

// Example: A simple box with rounded edges
$fn = 64;

module rounded_box(size, radius) {
  minkowski() {
    cube([size[0] - 2*radius, size[1] - 2*radius, size[2] - radius], center=true);
    cylinder(r=radius, h=radius);
  }
}

rounded_box([40, 30, 20], 3);
`;

export default function App() {
    const [source, setSource] = useState(DEFAULT_SCAD);
    const [modelUrl, setModelUrl] = useState(null);
    const [renderStatus, setRenderStatus] = useState('ready'); // ready | rendering | success | error
    const [renderOutput, setRenderOutput] = useState([]);
    const [aiLoading, setAiLoading] = useState(false);
    const [aiReady, setAiReady] = useState(false);
    const [messages, setMessages] = useState([
        {
            role: 'assistant',
            content: 'Welcome to **ARCadIA**! I can help you create 3D models. Try saying:\n\n• "Create a phone stand"\n• "Make a gear with 12 teeth"\n• "Add a hole in the center"',
        },
    ]);

    const workerRef = useRef(null);
    const aiWorkerRef = useRef(null);

    // Initialize AI worker
    useEffect(() => {
        const worker = new Worker(
            new URL('../ai/ai-worker.js', import.meta.url),
            { type: 'module' }
        );

        worker.onmessage = (e) => {
            const { type, payload } = e.data;
            switch (type) {
                case 'model-loaded':
                    setAiReady(true);
                    setAiLoading(false);
                    break;
                case 'model-loading':
                    setAiLoading(true);
                    break;
                case 'load-error':
                    setAiLoading(false);
                    console.error('AI Worker error:', payload);
                    break;
                case 'generate-result':
                    handleAiResult(payload);
                    break;
                case 'generate-error':
                    handleAiError(payload);
                    break;
            }
        };

        aiWorkerRef.current = worker;

        return () => worker.terminate();
    }, []);

    // Handle AI result — insert generated code
    const handleAiResult = useCallback((result) => {
        const { scadCode, explanation } = result;

        if (scadCode) {
            setSource((prev) => {
                // If the AI generated a complete model, replace; otherwise append
                if (scadCode.includes('module ') || scadCode.includes('$fn')) {
                    return scadCode;
                }
                return prev + '\n\n' + scadCode;
            });
        }

        setMessages((prev) => [
            ...prev,
            {
                role: 'assistant',
                content: explanation || 'Here\'s your updated model!',
                code: scadCode || null,
            },
        ]);
    }, []);

    const handleAiError = useCallback((error) => {
        setMessages((prev) => [
            ...prev,
            {
                role: 'assistant',
                content: `Sorry, I encountered an error: ${error}`,
            },
        ]);
    }, []);

    // Send chat message
    const handleSendMessage = useCallback(
        (text) => {
            if (!text.trim()) return;

            // Add user message
            setMessages((prev) => [...prev, { role: 'user', content: text }]);

            // Send to AI worker
            if (aiWorkerRef.current) {
                aiWorkerRef.current.postMessage({
                    type: 'generate',
                    payload: {
                        prompt: text,
                        currentCode: source,
                    },
                });
            }
        },
        [source]
    );

    // Handle render (placeholder for OpenSCAD WASM)
    const handleRender = useCallback(() => {
        setRenderStatus('rendering');
        setRenderOutput([{ type: 'info', text: 'Rendering...' }]);

        // Simulate render for now (OpenSCAD WASM integration will be added)
        setTimeout(() => {
            setRenderStatus('success');
            setRenderOutput([
                { type: 'info', text: 'Rendering complete.' },
                { type: 'info', text: 'Note: Full OpenSCAD WASM rendering will be integrated soon.' },
            ]);
        }, 1500);
    }, [source]);

    // Handle export
    const handleExport = useCallback(() => {
        // Create a downloadable .scad file
        const blob = new Blob([source], { type: 'text/plain' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = 'model.scad';
        a.click();
        URL.revokeObjectURL(url);
    }, [source]);

    return (
        <div className="app-container">
            <LoadingOverlay
                visible={aiLoading}
                text="Loading AI Model..."
                subText="Downloading and initializing FunctionGemma"
            />

            <Toolbar
                onRender={handleRender}
                onExport={handleExport}
                renderStatus={renderStatus}
                aiReady={aiReady}
            />

            <div className="main-content">
                <EditorPanel
                    source={source}
                    onChange={setSource}
                    renderOutput={renderOutput}
                />

                <ViewerPanel
                    modelUrl={modelUrl}
                    status={renderStatus}
                    source={source}
                />

                <ChatPanel
                    messages={messages}
                    onSendMessage={handleSendMessage}
                    aiReady={aiReady}
                />
            </div>
        </div>
    );
}
