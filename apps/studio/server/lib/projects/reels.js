// Finished reels in a normal folder of the user: "Agent Studio" in Movies, one folder for each project with a name people can
// read. Only copies: the project and its working files stay as they are, and nothing in the folder is ever overwritten.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFile } from 'node:child_process';
import { HttpError, rid } from '../util.js';
import * as settings from '../settings.js';
import * as workspaces from '../workspaces.js';
import * as versions from '../versions.js';
import { videoOf } from './store.js';
import { findFile } from './map.js';
import { isWsl, opener, windowsPath } from '../system.js';

const now = () => new Date().toISOString();
/** The folder in use: each further workspace has a folder of its own in it, that keeps its name. STUDIO_REELS_DIR is for tests. */
export const reelsRoot = () => process.env.STUDIO_REELS_DIR || settings.get().reelsDir || settings.REELS_DIR;
export const reelsDir = () => { const root = reelsRoot(); const w = workspaces.get(workspaces.current()); return w.id === workspaces.FIRST ? root : path.join(root, fileName(w.name)); };
/** A path for the screen: "Movies/Agent Studio". */
export const shownPath = (p) => (p.startsWith(`${os.homedir()}/`) ? p.slice(os.homedir().length + 1) : p);
/** A title as a file name: no signs a disk does not take, no dot in front, not endless. */
export const fileName = (t) => String(t || '').normalize('NFC').replace(/[/\\:*?"<>|\u0000-\u001f]+/g, ' ').replace(/\s+/g, ' ').replace(/^[. ]+|[. ]+$/g, '').slice(0, 80).trim() || 'Reel';

/** Copy without ever replacing a file: first under a hidden name, then to the free name in one step. */
export function copyNew(from, dir, base, ext) {
  const tmp = path.join(dir, `.copy-${rid(8)}${ext}`);
  try {
    fs.copyFileSync(from, tmp, fs.constants.COPYFILE_EXCL | fs.constants.COPYFILE_FICLONE);
    for (let n = 1; n < 1000; n += 1) {
      const to = path.join(dir, `${base}${n > 1 ? ` ${n}` : ''}${ext}`);
      try { try { fs.linkSync(tmp, to); } catch (e) { if (e.code === 'EEXIST') throw e; fs.copyFileSync(tmp, to, fs.constants.COPYFILE_EXCL); } return to; } catch (e) { if (e.code !== 'EEXIST') throw e; }
    }
    throw new HttpError(500, 'There are too many files with this name.');
  } finally { fs.rmSync(tmp, { force: true }); }
}

export class Reels {
  constructor({ runner, store }) {
    Object.assign(this, { runner, store });
    // A render that is finished is copied by itself. A problem with the folder never stops the project.
    runner.on('run', (run) => {
      const s = run.video && !run.test && run.stages.find((x) => x.id === run.video.stage); if (!s || s.status !== 'done' || run.video.draft) return;
      const done = run.stages.filter((x) => x.status === 'done').map((x) => x.finishedAt).join(); const key = `${run.video.at}|${run.status === 'done' ? done : ''}`; if ((this.seen ||= new Map()).get(run.id) === key) return;
      const first = !this.seen.has(run.id) && !this.fresh(run); this.seen.set(run.id, key); if (first) return; // finished before today's start: only when the user asks
      setImmediate(() => { try { this.save(run.id); } catch (e) { this.runner.log(run, { kind: 'info', text: `The finished reel could not be copied to ${shownPath(reelsDir())}: ${e.message} It is still in the project.` }); } });
    });
  }
  fresh(run) { return Date.now() - Date.parse(run.video.at || 0) < 600000; }

  /** The project's own folder. Remembered, so a new title does not make a second one. */
  folder(p) {
    const root = reelsDir(); const old = this.store.state(p.id).reel; if (old?.root === root && fs.existsSync(path.join(root, old.folder))) return path.join(root, old.folder);
    fs.mkdirSync(root, { recursive: true }); const base = fileName(this.store.line(p.id).title);
    for (let n = 1; n < 1000; n += 1) {
      const name = `${base}${n > 1 ? ` ${n}` : ''}`;
      try { fs.mkdirSync(path.join(root, name)); this.store.keep(p.id, (s) => { s.reel = { root, folder: name, files: {} }; }); return path.join(root, name); } catch (e) { if (e.code !== 'EEXIST') throw e; }
    }
    throw new HttpError(500, 'There are too many folders with this name.');
  }
  /** Copy what is finished: the video, the cover and the caption. What is there already is not copied twice. */
  save(id) { return this.in(id, () => this.saveHere(id)); }
  in(id, fn) { return workspaces.run(workspaces.of(this.store.needRun(id).run), fn); }
  saveHere(id) {
    const p = this.store.needRun(id); const { run } = p; const dir = this.runner.runDir(run.id); const v = videoOf(this.runner, run); if (!v || v.draft) throw new HttpError(409, 'There is no finished video yet.');
    const s = run.stages.find((x) => x.id === v.stage); const video = path.join(dir, s.folder, v.file); if (s.status !== 'done' || !fs.existsSync(video)) throw new HttpError(409, 'There is no finished video yet.');
    const made = [{ from: video, key: 'video', suffix: '' }]; const extra = (names, key, suffix) => { const f = findFile(dir, run, names, { step: 'deliver' }); if (f?.s.status === 'done') made.push({ from: f.file, key, suffix }); };
    extra(['cover.jpg', 'cover.png'], 'cover', ' cover'); extra(['caption.md'], 'caption', ' caption');
    const to = this.folder(p); const name = path.basename(to); const files = { ...this.store.state(p.id).reel.files }; const added = [];
    for (const f of made) {
      const print = versions.hashFile(f.from); const old = files[f.key]; if (old?.print === print && fs.existsSync(path.join(to, old.name))) continue;
      const out = copyNew(f.from, to, `${name}${f.suffix}`, f.key === 'caption' ? '.txt' : path.extname(f.from).toLowerCase()); files[f.key] = { name: path.basename(out), print, at: now() }; added.push(path.basename(out));
    }
    if (added.length) { this.store.keep(p.id, (x) => { x.reel = { ...x.reel, files }; }); this.runner.log(run, { kind: 'info', text: `Copied to ${shownPath(to)}: ${added.join(', ')}.` }); }
    return { folder: to, shown: shownPath(to), video: files.video.name, added };
  }
  /** Where this project's finished reel is, for the Deliver page. Null when it was not copied yet. */
  place(id) {
    const r = this.store.state(id).reel; if (!r?.files?.video || !fs.existsSync(path.join(r.root, r.folder, r.files.video.name))) return null;
    return { shown: shownPath(path.join(r.root, r.folder)), video: r.files.video.name };
  }
  /** Show in Finder. Copies the reel first when it is not there. */
  async show(id) { const r = this.save(id); await openInFinder(path.join(r.folder, r.video), true); return r; }
}
/** STUDIO_OPEN_BIN names another program (tests). */
export function openInFinder(target, select) {
  const mac = process.platform === 'darwin'; const bin = process.env.STUDIO_OPEN_BIN || opener();
  const place = !select || mac ? target : path.dirname(target); const args = select && mac ? ['-R', place] : [isWsl && !process.env.STUDIO_OPEN_BIN ? windowsPath(place) : place];
  return new Promise((resolve, reject) => { execFile(bin, args, { timeout: 10000 }, (e) => (e && !isWsl ? reject(new HttpError(500, `The folder could not be opened. You find it here: ${shownPath(select ? path.dirname(target) : target)}`)) : resolve())); });
}
