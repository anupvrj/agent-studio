# Security

Please report a security problem privately, not in a public issue: open [a private report](https://github.com/anupvrj/agent-studio/security/advisories/new). Say what you did, what happened and which version you use. Leave out keys, passwords and private files.

The newest version gets fixes.

## How the Studio protects your computer

- It only listens on your own computer, and a new browser needs a code that the Studio shows on that computer.
- Keys are encrypted in `.studio/`. Never share that folder.
- Agents run commands in a sandbox: they can write in their own project and cannot read your keys.
- Do not put the Studio on a public address. This version is made for one person on one computer.
