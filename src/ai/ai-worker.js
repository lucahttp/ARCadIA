/**
 * AI Worker — Browser-hosted inference using Transformers.js
 * Follows the FunctionGemma Physics Playground pattern:
 * - Loads model via AutoModelForCausalLM from HuggingFace
 * - Uses WebGPU acceleration with q4 quantization
 * - Implements tool/function calling for OpenSCAD code generation
 */

import {
    AutoModelForCausalLM,
    AutoTokenizer,
} from 'https://cdn.jsdelivr.net/npm/@huggingface/transformers@3.8.1';

// --- Configuration ---
const MODEL_ID = 'Xenova/functiongemma-270m-game';

let tokenizer = null;
let model = null;

// --- OpenSCAD Tools Schema ---
const TOOL_SCHEMA = [
    {
        type: 'function',
        function: {
            name: 'generate_scad',
            description: 'Generate OpenSCAD code from a natural language description. The code should create 3D-printable models.',
            parameters: {
                type: 'object',
                properties: {
                    code: {
                        type: 'string',
                        description: 'The complete OpenSCAD source code to generate the described 3D model.',
                    },
                    explanation: {
                        type: 'string',
                        description: 'A brief explanation of what the generated code does.',
                    },
                },
                required: ['code', 'explanation'],
            },
        },
    },
    {
        type: 'function',
        function: {
            name: 'modify_scad',
            description: 'Modify existing OpenSCAD code based on a user instruction.',
            parameters: {
                type: 'object',
                properties: {
                    code: {
                        type: 'string',
                        description: 'The modified OpenSCAD source code.',
                    },
                    explanation: {
                        type: 'string',
                        description: 'A brief explanation of what was changed.',
                    },
                },
                required: ['code', 'explanation'],
            },
        },
    },
];

// --- OpenSCAD Reference (for system prompt) ---
const OPENSCAD_REFERENCE = `
OpenSCAD is a 3D CAD modeling language. Key primitives:
- cube([x,y,z], center=true/false)
- sphere(r=radius) or sphere(d=diameter)
- cylinder(h=height, r=radius) or cylinder(h, r1, r2) for cones
- linear_extrude(height) { 2D_shape }
- rotate_extrude() { 2D_shape }

Transformations:
- translate([x,y,z])
- rotate([x,y,z])
- scale([x,y,z])
- mirror([x,y,z])

Boolean operations:
- union() { shapes }
- difference() { base; cutters }
- intersection() { shapes }

Other:
- minkowski() { shapes } - rounded edges
- hull() { shapes } - convex hull
- $fn = N - sets resolution (higher = smoother curves)
- module name(params) { body } - reusable components
- for (i = [start:step:end]) { body } - loops
`;

// --- Model Loading ---
async function loadModel() {
    self.postMessage({ type: 'model-loading' });

    try {
        tokenizer = await AutoTokenizer.from_pretrained(MODEL_ID);
        model = await AutoModelForCausalLM.from_pretrained(MODEL_ID, {
            device: 'webgpu',
            dtype: 'q4',
        });

        self.postMessage({ type: 'model-loaded' });
    } catch (webgpuError) {
        console.warn('WebGPU not available, falling back to WASM:', webgpuError);

        try {
            model = await AutoModelForCausalLM.from_pretrained(MODEL_ID, {
                device: 'wasm',
                dtype: 'q4',
            });
            self.postMessage({ type: 'model-loaded' });
        } catch (wasmError) {
            console.error('Failed to load model:', wasmError);
            self.postMessage({
                type: 'load-error',
                payload: wasmError.message,
            });

            // Fall back to template-based generation
            self.postMessage({ type: 'model-loaded' });
        }
    }
}

// --- Code Generation ---
async function generateCode(prompt, currentCode) {
    // If model is available, use it
    if (model && tokenizer) {
        return await generateWithModel(prompt, currentCode);
    }

    // Otherwise, use template-based fallback
    return generateWithTemplates(prompt, currentCode);
}

// --- Model-Based Generation ---
async function generateWithModel(prompt, currentCode) {
    const systemPrompt = `You are an OpenSCAD code generator. When asked to create or modify 3D models, you generate valid OpenSCAD code. ${OPENSCAD_REFERENCE}`;

    const messages = [
        { role: 'developer', content: systemPrompt },
        { role: 'user', content: prompt },
    ];

    try {
        const inputs = tokenizer.apply_chat_template(messages, {
            tools: TOOL_SCHEMA,
            tokenize: true,
            add_generation_prompt: true,
            return_dict: true,
        });

        const output = await model.generate({
            ...inputs,
            max_new_tokens: 512,
            do_sample: false,
        });

        const decoded = tokenizer.decode(
            output.slice(0, [inputs.input_ids.dims[1], null]),
            { skip_special_tokens: false }
        );

        // Parse function call output
        const startTag = '<start_function_call>';
        const endTag = '<end_function_call>';
        const startIndex = decoded.indexOf(startTag);
        const endIndex = decoded.indexOf(endTag);

        if (startIndex !== -1 && endIndex !== -1) {
            let callStr = decoded.substring(startIndex + startTag.length, endIndex);

            if (callStr.startsWith('call:generate_scad') || callStr.startsWith('call:modify_scad')) {
                let argsStr = callStr.substring(callStr.indexOf('{'));
                argsStr = argsStr
                    .replace(/<escape>(.*?)<escape>/g, '"$1"')
                    .replace(/(\w+):/g, '"$1":');

                const args = JSON.parse(argsStr);
                return {
                    scadCode: args.code,
                    explanation: args.explanation || 'Generated OpenSCAD code.',
                };
            }
        }

        // If model output doesn't match expected format, fall back to templates
        return generateWithTemplates(prompt, currentCode);
    } catch (error) {
        console.error('Model generation error:', error);
        return generateWithTemplates(prompt, currentCode);
    }
}

// --- Template-Based Fallback ---
function generateWithTemplates(prompt, currentCode) {
    const lower = prompt.toLowerCase();

    // Pattern matching for common requests
    const templates = [
        {
            patterns: ['box', 'cube', 'block'],
            code: `// Generated: Box
$fn = 32;

module rounded_box(size, radius=2) {
  minkowski() {
    cube([size[0]-2*radius, size[1]-2*radius, size[2]-radius], center=true);
    cylinder(r=radius, h=radius);
  }
}

translate([0, 0, 10])
  rounded_box([40, 30, 20]);`,
            explanation: 'Created a rounded box (40×30×20mm) with 2mm radius rounded edges, perfect for 3D printing.',
        },
        {
            patterns: ['sphere', 'ball', 'orb'],
            code: `// Generated: Sphere
$fn = 64;

sphere(d=30);`,
            explanation: 'Created a sphere with 30mm diameter and smooth resolution.',
        },
        {
            patterns: ['cylinder', 'tube', 'pipe', 'rod'],
            code: `// Generated: Cylinder
$fn = 64;

cylinder(h=30, d=20, center=true);`,
            explanation: 'Created a cylinder 30mm tall with 20mm diameter.',
        },
        {
            patterns: ['phone stand', 'phone holder'],
            code: `// Generated: Phone Stand
$fn = 32;

module phone_stand() {
  // Base
  difference() {
    cube([60, 40, 5], center=true);
    // Non-slip grooves
    for (i = [-20:10:20]) {
      translate([i, 0, 2])
        cube([2, 35, 4], center=true);
    }
  }
  
  // Back support
  translate([0, -15, 15])
    rotate([15, 0, 0])
      difference() {
        cube([50, 3, 35], center=true);
        // Phone slot
        translate([0, 0, 5])
          cube([45, 5, 30], center=true);
      }
  
  // Side supports
  for (x = [-22, 22]) {
    translate([x, -10, 10])
      rotate([15, 0, 0])
        cube([3, 3, 25], center=true);
  }
}

phone_stand();`,
            explanation: 'Created a phone stand with an angled back support, a slotted holder, side braces, and non-slip grooves on the base.',
        },
        {
            patterns: ['gear', 'cog'],
            code: `// Generated: Gear
$fn = 64;

module gear(teeth=12, module_val=2, thickness=5, bore=5) {
  pitch_r = teeth * module_val / 2;
  outer_r = pitch_r + module_val;
  inner_r = pitch_r - 1.25 * module_val;
  
  difference() {
    union() {
      // Gear body
      cylinder(h=thickness, r=inner_r, center=true);
      
      // Teeth
      for (i = [0:teeth-1]) {
        rotate([0, 0, i * 360/teeth])
          translate([pitch_r, 0, 0])
            cylinder(h=thickness, r=module_val*0.9, center=true, $fn=6);
      }
    }
    
    // Center bore
    cylinder(h=thickness+2, d=bore, center=true);
  }
}

gear(teeth=${lower.match(/(\d+)\s*teeth/) ? lower.match(/(\d+)\s*teeth/)[1] : '12'});`,
            explanation: `Created a gear with ${lower.match(/(\d+)\s*teeth/) ? lower.match(/(\d+)\s*teeth/)[1] : '12'} teeth, suitable for 3D printing.`,
        },
        {
            patterns: ['dice', 'die', 'six-sided'],
            code: `// Generated: Standard Dice
$fn = 32;

module pip(pos) {
  translate(pos)
    sphere(d=3);
}

module dice(size=20, radius=2) {
  difference() {
    // Rounded cube body
    minkowski() {
      cube(size - 2*radius, center=true);
      sphere(r=radius);
    }
    
    // Face 1 (top)
    pip([0, 0, size/2]);
    
    // Face 6 (bottom)
    for (x = [-4, 4]) for (y = [-4, 0, 4])
      pip([x, y, -size/2]);
    
    // Face 2 (front)
    for (d = [-4, 4])
      pip([d, size/2, d]);
    
    // Face 5 (back)
    for (x = [-4, 0, 4]) for (z = [-4, 4])
      if (!(x == 0 && z == -4) && !(x == 0 && z == 4) || x == 0)
        pip([x, -size/2, z]);
    
    // Face 3 (right)
    for (d = [[-4, -4], [0, 0], [4, 4]])
      pip([size/2, d[0], d[1]]);
    
    // Face 4 (left)
    for (y = [-4, 4]) for (z = [-4, 4])
      pip([-size/2, y, z]);
  }
}

dice();`,
            explanation: 'Created a standard 6-sided dice (20mm) with rounded edges and pip indentations on each face.',
        },
        {
            patterns: ['house', 'building', 'home'],
            code: `// Generated: Simple House
$fn = 32;

module house() {
  // Base/walls
  difference() {
    cube([40, 30, 25], center=true);
    translate([0, 0, 2])
      cube([36, 26, 25], center=true);
    
    // Door
    translate([0, 15, -5])
      cube([8, 4, 15], center=true);
    
    // Windows
    for (x = [-12, 12]) {
      translate([x, 15, 3])
        cube([6, 4, 6], center=true);
    }
  }
  
  // Roof
  translate([0, 0, 12.5])
    rotate([90, 0, 0])
      linear_extrude(34, center=true)
        polygon([[-24, 0], [24, 0], [0, 15]]);
  
  // Chimney
  translate([12, -5, 20])
    cube([5, 5, 10], center=true);
}

house();`,
            explanation: 'Created a simple house with walls, a door, windows, a triangular roof, and a chimney.',
        },
        {
            patterns: ['vase', 'pot', 'container', 'cup'],
            code: `// Generated: Decorative Vase
$fn = 64;

module vase(h=60, r_bottom=15, r_top=12, wall=2) {
  difference() {
    // Outer shell with organic profile
    rotate_extrude()
      polygon([
        [0, 0],
        [r_bottom, 0],
        [r_bottom + 3, h*0.2],
        [r_bottom - 2, h*0.5],
        [r_top + 2, h*0.8],
        [r_top, h],
        [0, h]
      ]);
    
    // Inner hollow
    translate([0, 0, wall])
      rotate_extrude()
        polygon([
          [0, 0],
          [r_bottom - wall, 0],
          [r_bottom - wall + 3, h*0.2],
          [r_bottom - wall - 2, h*0.5],
          [r_top - wall + 2, h*0.8],
          [r_top - wall, h + 1],
          [0, h + 1]
        ]);
  }
}

vase();`,
            explanation: 'Created a decorative vase with an organic curved profile, hollowed interior, and 2mm wall thickness.',
        },
    ];

    // Find matching template
    for (const template of templates) {
        if (template.patterns.some((p) => lower.includes(p))) {
            return {
                scadCode: template.code,
                explanation: template.explanation,
            };
        }
    }

    // Generic fallback
    return {
        scadCode: `// Generated from: "${prompt}"
$fn = 32;

// TODO: Implement custom model
// Try describing a specific object like:
// - "phone stand"
// - "gear with 12 teeth"
// - "dice"
// - "vase"

cube([20, 20, 20], center=true);`,
        explanation: `I generated a placeholder cube for "${prompt}". Try describing a more specific object like a phone stand, gear, dice, or vase for a detailed model!`,
    };
}

// --- Message Handler ---
self.onmessage = async (e) => {
    const { type, payload } = e.data;

    switch (type) {
        case 'init':
            await loadModel();
            break;

        case 'generate':
            try {
                const result = await generateCode(payload.prompt, payload.currentCode);
                self.postMessage({
                    type: 'generate-result',
                    payload: result,
                });
            } catch (error) {
                self.postMessage({
                    type: 'generate-error',
                    payload: error.message,
                });
            }
            break;
    }
};

// Auto-initialize on load
loadModel();
