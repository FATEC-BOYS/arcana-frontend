/** Turns `novidades/*.md` into the list that the site reads. With a base to compare, asks that a change brings its news. */
import { execFileSync } from "node:child_process";
import { readdirSync, readFileSync, writeFileSync } from "node:fs";

const FOLDER = "novidades/", NAME = /^(\d{4}-\d{2}-\d{2}-[a-z0-9-]{1,49})\.md$/;
const news = [];
for (const file of readdirSync(FOLDER)) {
  if (file === "LEIA.md") continue;
  const id = NAME.exec(file)?.[1];
  const [title, ...text] = readFileSync(FOLDER + file, "utf8").trim().split(/\n\s*\n/).map((p) => p.replace(/\s+/g, " ").trim());
  if (!id || Number.isNaN(Date.parse(id.slice(0, 10))) || !title) throw new Error(`${FOLDER}${file}: veja como escrever em ${FOLDER}LEIA.md`);
  if (/^interno:\s*\S/i.test(title)) continue;
  if (!text.length) throw new Error(`${FOLDER}${file}: falta o texto, depois do título e de uma linha em branco`);
  news.push({ id, title, text });
}
news.sort((a, b) => (a.id < b.id ? 1 : -1));
writeFileSync("public/novidades.json", JSON.stringify(news));

const base = process.argv[2];
if (base) {
  const changed = (...more) => execFileSync("git", ["diff", "--name-only", ...more, `${base}...HEAD`], { encoding: "utf8" }).split("\n").filter(Boolean);
  const touched = changed().some((f) => /^(src|public)\//.test(f));
  const told = changed("--diff-filter=A").some((f) => f.startsWith(FOLDER) && NAME.test(f.slice(FOLDER.length)));
  if (touched && !told) {
    console.error(`Esta mudança mexe no site e não conta nada a quem usa. Crie um arquivo em ${FOLDER}: veja ${FOLDER}LEIA.md`);
    process.exit(1);
  }
}
