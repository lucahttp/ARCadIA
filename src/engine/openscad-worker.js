/**
 * OpenSCAD WASM Worker
 * Runs OpenSCAD in a Web Worker via Emscripten-compiled WASM binary.
 * 
 * IMPORTANT: Emscripten's callMain() leaves the runtime in an "exited" state,
 * so we must create a FRESH instance for every render invocation.
 * This matches the reference openscad-playground approach.
 * 
 * Protocol:
 *   Main → Worker: { type: 'render', payload: { source, format, args?, isPreview? } }
 *   Worker → Main: { type: 'stdout'|'stderr', payload: string }
 *   Worker → Main: { type: 'result', payload: { output: Uint8Array, format, elapsedMs, isPreview } }
 *   Worker → Main: { type: 'error', payload: string }
 */

import OpenSCAD from './openscad.js';

/**
 * Create a fresh OpenSCAD WASM instance.
 * Must be called for EVERY render — instances are single-use after callMain().
 */
async function createInstance() {
    const instance = await OpenSCAD({
        noInitialRun: true,
        locateFile: (path) => {
            if (path.endsWith('.wasm')) {
                return '/openscad.wasm';
            }
            return path;
        },
        print: (text) => {
            self.postMessage({ type: 'stdout', payload: text });
        },
        printErr: (text) => {
            self.postMessage({ type: 'stderr', payload: text });
        },
    });

    instance.FS.chdir('/');
    return instance;
}

async function render({ source, format = 'stl', args = [], isPreview = false }) {
    const start = performance.now();

    try {
        // Fresh instance every time — Emscripten can't reuse after callMain()
        const inst = await createInstance();

        // Write source file to virtual FS
        const inputPath = '/input.scad';
        const actualFormat = format === 'glb' || format === '3mf' ? 'off' : format;
        const outputPath = `/output.${actualFormat}`;

        // Prepend $preview=true; for preview renders to speed up compilation
        const finalSource = isPreview ? `$preview=true;\n${source}` : source;
        inst.FS.writeFile(inputPath, finalSource);

        // Build CLI arguments
        const exportFormat = actualFormat === 'stl' ? 'binstl' : actualFormat;
        const cliArgs = [
            inputPath,
            '-o', outputPath,
            '--export-format=' + exportFormat,
            '--backend=manifold',
            ...args,
        ];

        console.log(`[OpenSCAD Worker] ${isPreview ? 'PREVIEW' : 'RENDER'} with args:`, cliArgs);

        // Execute OpenSCAD
        let exitCode;
        try {
            exitCode = inst.callMain(cliArgs);
        } catch (e) {
            if (typeof e === 'number' && inst.formatException) {
                e = inst.formatException(e);
            }
            throw new Error(`OpenSCAD execution failed: ${e}`);
        }

        const elapsed = performance.now() - start;

        if (exitCode !== 0) {
            throw new Error(`OpenSCAD exited with code ${exitCode}`);
        }

        // Read output file
        let output;
        try {
            output = inst.FS.readFile(outputPath);
        } catch (e) {
            throw new Error(`Failed to read output file: ${e}`);
        }

        // Send result back (transferring the ArrayBuffer for zero-copy)
        self.postMessage({
            type: 'result',
            payload: {
                output: output,
                format: actualFormat,
                exitCode,
                elapsedMs: Math.round(elapsed),
                isPreview: isPreview,
            },
        }, [output.buffer]);

    } catch (error) {
        const elapsed = performance.now() - start;
        self.postMessage({
            type: 'error',
            payload: `${error.message} (after ${Math.round(elapsed)}ms)`,
        });
    }
}

// --- Message Handler ---
self.onmessage = async (e) => {
    const { type, payload } = e.data;

    switch (type) {
        case 'render':
            await render(payload);
            break;

        case 'init':
            // Warm up: create and discard one instance to trigger WASM caching
            try {
                await createInstance();
                self.postMessage({ type: 'ready' });
            } catch (err) {
                self.postMessage({ type: 'error', payload: `Failed to init OpenSCAD: ${err.message}` });
            }
            break;
    }
};
