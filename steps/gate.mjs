// A checkpoint with no work of its own: the pipeline puts `gate: approval` on it so the user approves once,
// and every step after it (for example voice and director, side by side) starts from that one approval.
import fs from 'node:fs'; import path from 'node:path';
fs.writeFileSync(path.join(process.env.STAGE_DIR, 'handoff.json'), JSON.stringify({ status: 'ok', summary: 'Approved by the user.' }));
