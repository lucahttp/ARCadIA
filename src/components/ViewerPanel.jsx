import React, { useRef, useEffect, useState } from 'react';
import * as THREE from 'three';
import { STLLoader } from 'three/examples/jsm/loaders/STLLoader';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls';

export default function ViewerPanel({ modelUrl, status }) {
    const containerRef = useRef(null);
    const rendererRef = useRef(null);
    const sceneRef = useRef(null);
    const cameraRef = useRef(null);
    const controlsRef = useRef(null);
    const meshRef = useRef(null);

    // Initialize Three.js scene
    useEffect(() => {
        if (!containerRef.current) return;

        // Scene setup
        const scene = new THREE.Scene();
        scene.background = new THREE.Color('#f8fafc');
        sceneRef.current = scene;

        // Camera setup
        const rect = containerRef.current.getBoundingClientRect();
        const camera = new THREE.PerspectiveCamera(45, rect.width / rect.height, 0.1, 1000);
        camera.position.set(50, 50, 50);
        cameraRef.current = camera;

        // Renderer setup
        const renderer = new THREE.WebGLRenderer({ antialias: true });
        renderer.setSize(rect.width, rect.height);
        renderer.setPixelRatio(window.devicePixelRatio);
        containerRef.current.appendChild(renderer.domElement);
        rendererRef.current = renderer;

        // Lights
        const ambientLight = new THREE.AmbientLight(0xffffff, 0.6);
        scene.add(ambientLight);

        const directLight = new THREE.DirectionalLight(0xffffff, 0.8);
        directLight.position.set(100, 100, 100);
        scene.add(directLight);

        // Ground Grid
        const grid = new THREE.GridHelper(200, 20, 0xcccccc, 0xeeeeee);
        grid.rotation.x = 0; // It's already horizontal in Three.js (XZ plane)
        scene.add(grid);

        // Axes
        const axes = new THREE.AxesHelper(50);
        scene.add(axes);

        // Controls
        const controls = new OrbitControls(camera, renderer.domElement);
        controls.enableDamping = true;
        controlsRef.current = controls;

        // Animation loop
        let animationId;
        const animate = () => {
            animationId = requestAnimationFrame(animate);
            controls.update();
            renderer.render(scene, camera);
        };
        animate();

        // Resize handler
        const handleResize = () => {
            if (!containerRef.current) return;
            const newRect = containerRef.current.getBoundingClientRect();
            camera.aspect = newRect.width / newRect.height;
            camera.updateProjectionMatrix();
            renderer.setSize(newRect.width, newRect.height);
        };
        window.addEventListener('resize', handleResize);

        return () => {
            window.removeEventListener('resize', handleResize);
            cancelAnimationFrame(animationId);
            renderer.dispose();
            if (containerRef.current && renderer.domElement) {
                containerRef.current.removeChild(renderer.domElement);
            }
        };
    }, []);

    // Load STL model when modelUrl changes
    useEffect(() => {
        if (!modelUrl || !sceneRef.current) return;

        const loader = new STLLoader();
        loader.load(modelUrl, (geometry) => {
            // Remove old mesh
            if (meshRef.current) {
                sceneRef.current.remove(meshRef.current);
                meshRef.current.geometry.dispose();
                meshRef.current.material.dispose();
            }

            // Center and scale geometry
            geometry.computeBoundingBox();
            const center = new THREE.Vector3();
            geometry.boundingBox.getCenter(center);
            geometry.translate(-center.x, -center.y, -center.z);

            // Material: Neo-brutalist style (solid clean color with distinct edges)
            const material = new THREE.MeshPhongMaterial({
                color: '#6366f1', // Indigo
                specular: 0x111111,
                shininess: 30,
            });

            const mesh = new THREE.Mesh(geometry, material);

            // Add wireframe overlay for that "cad" look
            const wireframe = new THREE.WireframeGeometry(geometry);
            const lineMaterial = new THREE.LineBasicMaterial({ color: '#1e1b4b', linewidth: 1, opacity: 0.3, transparent: true });
            const line = new THREE.LineSegments(wireframe, lineMaterial);
            mesh.add(line);

            sceneRef.current.add(mesh);
            meshRef.current = mesh;

            // Fit camera to model
            const box = new THREE.Box3().setFromObject(mesh);
            const size = new THREE.Vector3();
            box.getSize(size);
            const maxDim = Math.max(size.x, size.y, size.z);
            const fov = cameraRef.current.fov * (Math.PI / 180);
            let cameraZ = Math.abs(maxDim / 2 / Math.tan(fov / 2));
            cameraZ *= 2.5; // Zoom out a bit

            cameraRef.current.position.set(cameraZ, cameraZ, cameraZ);
            cameraRef.current.lookAt(0, 0, 0);
            controlsRef.current.update();
        });
    }, [modelUrl]);

    return (
        <div className="viewer-panel">
            <div style={{ height: 4, background: 'var(--neo-black)' }}></div>

            <div className="panel-header">
                <h2>
                    <i className="fas fa-cube" style={{ marginRight: 8 }}></i>
                    3D Viewer
                </h2>
                <div className="status-badge" style={{
                    fontSize: '0.6rem',
                    padding: '2px 8px',
                    borderColor: status === 'previewing' ? 'var(--neo-blue)' : 'var(--neo-green)',
                    color: status === 'previewing' ? 'var(--neo-blue)' : 'var(--neo-green)',
                    background: status === 'previewing' ? '#eff6ff' : '#f0fdf4'
                }}>
                    <div className={`status-dot ${status}`} style={{
                        background: status === 'previewing' ? 'var(--neo-blue)' : undefined
                    }}></div>
                    {status.toUpperCase()}
                </div>
            </div>

            <div className="viewer-container" ref={containerRef} style={{ background: '#f8fafc', position: 'relative' }}>
                {(status === 'rendering' || status === 'previewing') && (
                    <div style={{
                        position: 'absolute',
                        bottom: 20,
                        left: '50%',
                        transform: 'translateX(-50%)',
                        background: 'rgba(255, 255, 255, 0.95)',
                        color: status === 'previewing' ? 'var(--neo-blue)' : 'var(--neo-green)',
                        padding: '4px 12px',
                        borderRadius: 2,
                        fontFamily: 'var(--font-mono)',
                        fontSize: '11px',
                        fontWeight: 'bold',
                        zIndex: 10,
                        border: `2px solid ${status === 'previewing' ? 'var(--neo-blue)' : 'var(--neo-green)'}`,
                        boxShadow: '4px 4px 0 var(--neo-black)',
                        textTransform: 'uppercase',
                        letterSpacing: '0.05em'
                    }}>
                        {status === 'previewing' ? 'Syncing Preview...' : 'Rendering Final...'}
                    </div>
                )}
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
                <span><i className="fas fa-mouse-pointer" style={{ marginRight: 4 }}></i> Drag: rotate | Shift+Drag: pan | Scroll: zoom</span>
                <span>Production Mode</span>
            </div>
        </div>
    );
}
