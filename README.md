# Shellwood

[Play Shellwood](https://lilmnstr-xak3p.github.io/shellwood/)

An offline 3D Linux learning game for a keyboard and a WebGL-capable browser. Open index.html with the other files beside it. The standalone Shellwood.html edition bundles the same game into one file.

## Download for your LMS

[Download Shellwood SCORM 1.2 (ZIP)](https://lilmnstr-xak3p.github.io/shellwood/Shellwood-SCORM-1.2.zip)

Upload the ZIP directly to your LMS as a SCORM 1.2 activity. Leave it zipped. Students can resume their progress and earn a passing score by completing all 92 challenges.

## Playing

Choose a fictional username, customize the character and enter the village. Try whoami first. Type a spell and press Return. The terminal accepts a teaching subset of Linux commands. Use Show spell during lessons, the up arrow to recall a command, and Retry task to restore the current checkpoint. Menu also lets you restart a chapter. Browser storage keeps one adventure per origin when available. Export progress record is a JSON snapshot for inspection only.

Select Walk to stroll using WASD or arrow keys. Press Enter to type again. Walking is sightseeing. Using Map or clicking a landmark attempts to change directories, subject to permissions. Type the required command for lesson credit. Talk gives advice from a nearby resident.

## Getting unstuck

If the shed still contains items, Tux shows their names, including hidden entries. The **Type** buttons put an example in the terminal for you to inspect and run. **Move everything** puts the contents into a new sibling folder such as `shed-saved`, leaving the shed empty. Existing backup folders are kept. You still need to run `rmdir` yourself.

**Undo last change** reverses one ungraded filesystem change within the current task, until you reload or reach another checkpoint. **Retry task** returns to the checkpoint, which may include things created earlier. The guide also explains wrong paths, permissions, and the difference between files and directories.

## Teaching sequence

| Stage | Practice |
| --- | --- |
| Neophyte, levels 1–2 | Identity, listing, file types, absolute and relative paths, / versus /root, and the Tux familiar |
| Neophyte, levels 3–4 | Building, copying, moving and removing objects, viewing text, redirection, nano and Vim |
| Mage trial | Nine practical tasks to unlock sudo |
| Mage | Residents, groups, ownership, access modes and services |
| Archmage trial | Six practical administration tasks to unlock login shells |
| Archmage | Switching users, logs, routing, name resolution, SHA-256 and a simulated SSH visit |
| Final duel | Fourteen tasks for Linus across both villages |

Ask students to explain how an absolute path differs from a relative one, why a shared file may still be inaccessible and which user performs shell redirection. Have them predict what a command will do before casting it.

The shell is a local model, with simplified permissions, editors, command flags and output. There are no real accounts, servers, credentials, or system changes. Digests use Web Crypto. SSH keys are fictional practice tokens. The lesson checker normalizes many paths and listing flags but does not recognize every equivalent Linux command. The campaign is for practice, not secure grading. The spellbook stays available during trials.

## GitHub Pages

Place the contents of this directory at the root of the publishing branch with index.html at the top level. Serve as a static site over HTTPS. No package installation, API keys, or build step are required. Keep the included license files alongside the game.

## Source

- index.html contains the UI and styles.
- game.js contains the scene, chapters, simulated hosts, shell, task validation and controls. Edit the chapters array to modify the curriculum. USER expands to the avatar name.
- Three.js r160, Nunito and Fraunces are bundled locally. Their licenses are included.
