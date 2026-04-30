const fs = require('fs');
const path = require('path');

function findWasm() {
    const parentDir = path.join(__dirname, '..');
    const wasmPath = path.join(parentDir, 'sha3_wasm_bg.wasm');
    if (fs.existsSync(wasmPath)) return wasmPath;
    const files = fs.readdirSync(parentDir);
    const found = files.find(f => f.includes('sha3') && f.endsWith('.wasm'));
    if (!found) throw new Error('WASM file not found in ' + parentDir);
    return path.join(parentDir, found);
}

const WASM_PATH = findWasm();
let wasmInstance = null;

async function loadWasm() {
    if (wasmInstance) return wasmInstance;
    const buf = fs.readFileSync(WASM_PATH);
    const mod = await WebAssembly.compile(buf);
    wasmInstance = await WebAssembly.instantiate(mod, {});
    return wasmInstance;
}

async function solvePoW(config) {
    const instance = await loadWasm();
    const mem = instance.exports.memory;
    
    const prefix = config.salt + '_' + config.expire_at + '_';
    
    function writeString(str) {
        const enc = Buffer.from(str, 'utf8');
        const ptr = instance.exports.__wbindgen_export_0(enc.length, 1);
        const view = new Uint8Array(mem.buffer);
        for (let i = 0; i < enc.length; i++) {
            view[ptr + i] = enc[i];
        }
        return { ptr: ptr, len: enc.length };
    }
    
    const retptr = instance.exports.__wbindgen_add_to_stack_pointer(-16);
    
    try {
        const challengeInfo = writeString(config.challenge);
        const prefixInfo = writeString(prefix);
        
        instance.exports.wasm_solve(
            retptr,
            challengeInfo.ptr,
            challengeInfo.len,
            prefixInfo.ptr,
            prefixInfo.len,
            config.difficulty
        );
        
        const view = new Int32Array(mem.buffer);
        const status = view[retptr / 4];
        
        if (status === 0) {
            throw new Error('PoW solve failed - no solution found');
        }
        
        const floatView = new Float64Array(mem.buffer);
        const answer = Math.floor(floatView[(retptr + 8) / 8]);
        
        const result = {
            algorithm: config.algorithm,
            challenge: config.challenge,
            salt: config.salt,
            answer: answer,
            signature: config.signature,
            target_path: config.target_path
        };
        
        return Buffer.from(JSON.stringify(result)).toString('base64');
    } finally {
        instance.exports.__wbindgen_add_to_stack_pointer(16);
    }
}

module.exports = { solvePoW };
