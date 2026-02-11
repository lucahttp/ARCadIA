import React, { useRef, useEffect } from 'react';
import Editor from '@monaco-editor/react';

// OpenSCAD language configuration for Monaco
const OPENSCAD_LANGUAGE = {
    defaultToken: '',
    tokenPostfix: '.scad',

    keywords: [
        'module', 'function', 'if', 'else', 'for', 'let', 'each',
        'intersection_for', 'assign', 'use', 'include', 'true', 'false', 'undef',
    ],

    builtins: [
        'cube', 'sphere', 'cylinder', 'polyhedron', 'circle', 'square', 'polygon',
        'text', 'linear_extrude', 'rotate_extrude', 'scale', 'rotate', 'translate',
        'mirror', 'multmatrix', 'color', 'offset', 'hull', 'minkowski',
        'union', 'difference', 'intersection', 'render', 'surface', 'projection',
        'import', 'resize', 'children', 'echo', 'assert',
        'abs', 'ceil', 'concat', 'cos', 'cross', 'exp', 'floor', 'len', 'ln',
        'log', 'lookup', 'max', 'min', 'norm', 'pow', 'rands', 'round', 'sign',
        'sin', 'sqrt', 'tan', 'acos', 'asin', 'atan', 'atan2', 'chr', 'ord', 'str',
    ],

    operators: [
        '=', '>', '<', '!', '~', '?', ':',
        '==', '<=', '>=', '!=', '&&', '||',
        '+', '-', '*', '/', '%', '^',
    ],

    symbols: /[=><!~?:&|+\-*\/\^%]+/,

    tokenizer: {
        root: [
            [/[a-zA-Z_$][\w$]*/, {
                cases: {
                    '@keywords': 'keyword',
                    '@builtins': 'type.identifier',
                    '@default': 'identifier',
                },
            }],
            { include: '@whitespace' },
            [/[{}()\[\]]/, '@brackets'],
            [/@symbols/, {
                cases: {
                    '@operators': 'operator',
                    '@default': '',
                },
            }],
            [/\d*\.\d+([eE][\-+]?\d+)?/, 'number.float'],
            [/\d+/, 'number'],
            [/"([^"\\]|\\.)*$/, 'string.invalid'],
            [/"/, { token: 'string.quote', bracket: '@open', next: '@string' }],
        ],
        comment: [
            [/[^\/*]+/, 'comment'],
            [/\/\*/, 'comment', '@push'],
            [/\*\//, 'comment', '@pop'],
            [/[\/*]/, 'comment'],
        ],
        string: [
            [/[^\\"]+/, 'string'],
            [/"/, { token: 'string.quote', bracket: '@close', next: '@pop' }],
        ],
        whitespace: [
            [/[ \t\r\n]+/, 'white'],
            [/\/\*/, 'comment', '@comment'],
            [/\/\/.*$/, 'comment'],
        ],
    },
};

// Custom dark theme matching our design
const ARCADIA_THEME = {
    base: 'vs',
    inherit: true,
    rules: [
        { token: 'keyword', foreground: 'a855f7', fontStyle: 'bold' },
        { token: 'type.identifier', foreground: '3b82f6', fontStyle: 'bold' },
        { token: 'comment', foreground: '94a3b8', fontStyle: 'italic' },
        { token: 'number', foreground: 'f97316' },
        { token: 'number.float', foreground: 'f97316' },
        { token: 'string', foreground: '22c55e' },
        { token: 'operator', foreground: 'ec4899' },
        { token: 'identifier', foreground: '1a1a1a' },
    ],
    colors: {
        'editor.background': '#ffffff',
        'editor.foreground': '#1a1a1a',
        'editorCursor.foreground': '#a855f7',
        'editor.lineHighlightBackground': '#f5f3ff',
        'editorLineNumber.foreground': '#94a3b8',
        'editorLineNumber.activeForeground': '#a855f7',
        'editor.selectionBackground': '#c4b5fd40',
        'editor.inactiveSelectionBackground': '#c4b5fd20',
    },
};

export default function EditorPanel({ source, onChange, renderOutput }) {
    const editorRef = useRef(null);

    function handleEditorDidMount(editor, monaco) {
        editorRef.current = editor;

        // Register OpenSCAD language
        monaco.languages.register({ id: 'openscad' });
        monaco.languages.setMonarchTokensProvider('openscad', OPENSCAD_LANGUAGE);
        monaco.editor.defineTheme('arcadia', ARCADIA_THEME);
        monaco.editor.setTheme('arcadia');
    }

    function handleEditorChange(value) {
        if (onChange) onChange(value);
    }

    return (
        <div className="editor-panel">
            {/* Header Strip */}
            <div style={{ height: 4, background: 'var(--neo-black)' }}></div>

            <div className="panel-header">
                <h2>
                    <i className="fas fa-code" style={{ marginRight: 8 }}></i>
                    OpenSCAD Editor
                </h2>
                <div className="status-badge" style={{ fontSize: '0.6rem', padding: '2px 8px' }}>
                    <i className="fas fa-file-code"></i>
                    model.scad
                </div>
            </div>

            <div className="editor-container">
                <Editor
                    height="100%"
                    defaultLanguage="openscad"
                    value={source}
                    onChange={handleEditorChange}
                    onMount={handleEditorDidMount}
                    options={{
                        fontSize: 14,
                        fontFamily: "'Fira Code', 'Cascadia Code', monospace",
                        fontLigatures: true,
                        minimap: { enabled: false },
                        lineNumbers: 'on',
                        renderLineHighlight: 'line',
                        scrollBeyondLastLine: false,
                        padding: { top: 12, bottom: 12 },
                        automaticLayout: true,
                        tabSize: 2,
                        wordWrap: 'on',
                        bracketPairColorization: { enabled: true },
                    }}
                />
            </div>

            {/* Output Console */}
            {renderOutput.length > 0 && (
                <div className="output-console">
                    {renderOutput.map((line, i) => (
                        <div key={i} className={line.type === 'error' ? 'error' : line.type === 'warning' ? 'warning' : ''}>
                            <span style={{ opacity: 0.5 }}>[{line.type}]</span> {line.text}
                        </div>
                    ))}
                </div>
            )}
        </div>
    );
}
