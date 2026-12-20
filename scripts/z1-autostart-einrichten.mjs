// Autostart einrichten: Start-Datei für Termux:Boot schreiben. 🦁 n ❤️
import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

export async function autostartEinrichten({ homeDir = os.homedir(), repoDir = process.cwd() } = {}) {
  const bootDir = path.join(homeDir, ".termux", "boot");
  await fs.mkdir(bootDir, { recursive: true });
  const startDatei = path.join(bootDir, "01-z1.sh");
  const inhalt = `#!/data/data/com.termux/files/usr/bin/bash\nbash "${path.join(repoDir, "scripts", "z1-autostart.sh")}"\n`;
  await fs.writeFile(startDatei, inhalt, { mode: 0o700 });
  await fs.chmod(startDatei, 0o700);
  return startDatei;
}

if (process.argv[1] && fileURLToPath(import.meta.url) === path.resolve(process.argv[1])) {
  const datei = await autostartEinrichten();
  console.log(`Autostart eingerichtet: ${datei}`);
  console.log("Wichtig: Die App Termux:Boot muss einmal geöffnet werden,");
  console.log("damit Android den Start erlaubt. Herz ist Trumpf. 🦁 n ❤️");
}
