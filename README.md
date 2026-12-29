# Agent Studio

Turn an idea into a finished vertical video, on your own computer. You describe the video; a team of AI agents researches it, writes the script, plans the scenes, records the voice, edits and renders. You approve each step, and nothing is posted without you.

It runs on the AI accounts you already have: a Claude plan or API key, a ChatGPT plan, or an OpenRouter key.

## Start

You need [Node.js](https://nodejs.org) 24 or newer, [Git](https://git-scm.com/downloads), and about 8 GB of free space. A computer with 16 GB of memory is comfortable.

```bash
git clone https://github.com/anupvrj/agent-studio.git agent-studio
cd agent-studio
npm run setup
```

Setup checks your computer, asks before it installs anything, and opens the Studio in your browser at http://localhost:4700. There you:

1. **Install what is needed.** The page shows what is missing and installs it with one button. It shows every command first.
2. **Create your account.** It stays on your computer. The Studio shows a 6-digit code in a small window or in the terminal, so only you can create it.
3. **Get your studio ready.** The dashboard helps you connect an AI and your apps. An [ElevenLabs](https://elevenlabs.io) key gives your videos a voice.

Then press **New project** and describe your video.

### What setup does on your system

| System | What happens |
|---|---|
| Mac | Installs [Homebrew](https://brew.sh) if it is missing. It asks for your Mac password. |
| Linux | Installs FFmpeg, Python, the sandbox for agents and the parts a hidden browser needs, with the package tool of your system (`apt`, `dnf`, `pacman` or `zypper`). It asks for your password. |
| Windows 10 or 11 | Uses WSL 2, the Linux that is part of Windows, because agents only have a sandbox there. If it is not set up yet, setup turns it on; you may have to restart Windows and run `npm run setup` once more. |

On Mac and Linux without Node.js, run `./setup.sh`. It gets Node.js too.

## Every day

Run these in the `agent-studio` folder, on every system:

| Command | What it does |
|---|---|
| `npm start` | Starts the Studio |
| `npm stop` | Closes it |
| `npm restart` | Loads the newest code, after an update |
| `npm run undo` | Goes back to the version before the last restart |
| `npm run setup` | Checks everything again. Safe to run at any time |

To update on Mac or Linux: `git pull`, then `npm run setup` and `npm restart`. On Windows, do this in the `agent-studio` folder inside WSL.

## Your data

- Projects are in `projects/`. Settings, sign-ins and keys are in `.studio/`; keys are encrypted. On a Mac the key to them is in the Keychain, on other systems in a file only your user can read.
- The Studio only listens on your own computer. What an agent needs goes to the AI and the apps you connected, and nowhere else.
- Agents run their commands in a sandbox: they can write in their own project and not read your keys or your other files.
- Things that leave your computer, like posts and emails, wait for your OK, unless you change that in Settings.

## When something is wrong

- **The page does not open:** run `npm start` and read what it says. More is in `.studio/server.log`.
- **"another program uses port 4700":** close that program, or choose another port, for example `STUDIO_PORT=4800 npm start` on Mac and Linux.
- **A tool stays "Missing":** run `npm run setup` again in a terminal, then press **Check again**.
- **You see no code when you create the account:** run `npm restart` in a terminal, leave it open and try again. The code appears there.

How the Studio is built is described in [apps/studio/README.md](apps/studio/README.md).

## Licence

Agent Studio is source available under the [Sustainable Use License](LICENSE.md). In short:

- You may use it, change it and make videos with it, for yourself or inside your own company, free of charge. The videos you make are yours.
- You may share it with others, free of charge and for non-commercial purposes.
- You may not sell it, or offer it to others as a paid product or service.

This is a summary; the text in [LICENSE.md](LICENSE.md) is what counts. Parts made by others keep their own licences: see [THIRD-PARTY-NOTICES.md](THIRD-PARTY-NOTICES.md).

## Help and ideas

Found a problem or missing something? [Open an issue](https://github.com/anupvrj/agent-studio/issues). For a security problem, read [SECURITY.md](SECURITY.md) first. How to take part is in [CONTRIBUTING.md](CONTRIBUTING.md), and what is new is in [CHANGELOG.md](CHANGELOG.md).
