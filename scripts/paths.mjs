// Classifies the .claude/ path references of the release files by the rules of scripts/paths.json
// (docs/group.md#project-relative-paths). A rule is matched in the order of the file, the first match decides, and a reference
// that no rule matches is an error that names the file, the line and the path.
import { readFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const MARKER = ".claude/";
// A path ends at a space, a quote, a backtick, a bracket, a pipe, a separator, a comma or a backslash.
const PATH_END = /[\s`'"()<>|;&,\\]/;
const VARIABLE_PREFIX = /\$\{?[A-Za-z_][A-Za-z0-9_]*\}?\/$/;

// readRules returns the configuration of scripts/paths.json: the prefixes that name the project root, the prefix of a rewritten
// reference, and the ordered rules.
export function readRules(file = join(ROOT, "scripts", "paths.json")) {
  return JSON.parse(readFileSync(file, "utf8"));
}

// ruleMatches reports whether a rule matches a reference: the file, the text before the marker and the folder are checked when
// the rule names them. A folder of "" matches only the bare .claude/ with no path after it.
function ruleMatches(rule, rel, before, rest) {
  if (rule.file !== undefined && rule.file !== rel) return false;
  if (rule.before !== undefined && !before.endsWith(rule.before)) return false;
  if (rule.folder === undefined) return true;
  if (rule.folder === "") return rest === "";
  return rest === rule.folder || rest.startsWith(`${rule.folder}/`);
}

// classifyText returns the references of one release file, each with its rule index, kind and the span to rewrite, and the errors
// of the references that no rule matches. A maker reference keeps the project-root prefix that it had, so the rewrite drops it.
export function classifyText(rel, text, config) {
  const occurrences = [];
  const errors = [];
  let lineStart = 0;
  text.split("\n").forEach((line, index) => {
    let at = line.indexOf(MARKER);
    while (at >= 0) {
      const before = line.slice(0, at);
      const restStart = at + MARKER.length;
      let restEnd = restStart;
      while (restEnd < line.length && !PATH_END.test(line[restEnd])) restEnd += 1;
      // A sentence that ends right after the bare marker, such as "under .claude/.", names no path after it.
      const raw = line.slice(restStart, restEnd);
      const rest = /^[.:]+$/.test(raw) ? "" : raw;
      const path = `${MARKER}${rest}`;
      const where = `${rel}:${index + 1}`;
      const ruleIndex = config.rules.findIndex((rule) => ruleMatches(rule, rel, before, rest));
      if (ruleIndex < 0) {
        errors.push(`${where}: unclassified path ${path}`);
      } else {
        const rule = config.rules[ruleIndex];
        const projectRoot = config.projectRootPrefixes.find((prefix) => before.endsWith(prefix));
        const variable = VARIABLE_PREFIX.exec(before);
        if (rule.kind === "maker" && variable && projectRoot === undefined && !before.endsWith(config.rewrittenPrefix)) {
          errors.push(`${where}: unknown variable prefix ${variable[0]} before ${path}`);
        } else {
          const prefix = projectRoot ?? (before.endsWith(config.rewrittenPrefix) ? config.rewrittenPrefix : "");
          const span = projectRoot !== undefined ? projectRoot.length : 0;
          occurrences.push({
            ruleIndex,
            kind: rule.kind,
            path,
            line: index + 1,
            prefix,
            // The span replaced by a rewrite: the dropped project-root prefix and the marker.
            start: lineStart + at - span,
            end: lineStart + restStart,
          });
        }
      }
      at = line.indexOf(MARKER, at + 1);
    }
    lineStart += line.length + 1;
  });
  return { occurrences, errors };
}

// rewriteText replaces each maker occurrence by the rewritten prefix and the marker, from the last to the first, so that the spans
// of the earlier occurrences stay valid.
export function rewriteText(text, occurrences, rewrittenPrefix) {
  let result = text;
  for (const occurrence of [...occurrences].sort((a, b) => b.start - a.start)) {
    if (occurrence.kind !== "maker") continue;
    result = `${result.slice(0, occurrence.start)}${rewrittenPrefix}${MARKER}${result.slice(occurrence.end)}`;
  }
  return result;
}

// relocationPattern returns the pattern of one relocation: a name matches as a whole file name, after a character that cannot end a
// name, or after the escaped tab or newline of a printf format. A name that is followed by a letter, a digit or an underscore does not match.
function relocationPattern(names) {
  const alternatives = names.map((name) => name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")).join("|");
  return new RegExp(`(?:(?<=[^A-Za-z0-9_.-])|(?<=\\\\[tn]))(?:${alternatives})(?![A-Za-z0-9_])`, "g");
}

// relocateText returns text with each name of the relocations replaced by its new path. A relocation changes only the released
// text; a name of a relocation is never kept in a rewritten file, so a second relocation of the same text changes nothing.
export function relocateText(text, relocations) {
  return relocations.reduce((result, { names, to }) => result.replace(relocationPattern(names), to), text);
}

// ruleLabel names a rule in an error: its file, its text before the marker and its folder.
export function ruleLabel(rule) {
  const parts = [];
  if (rule.file !== undefined) parts.push(rule.file);
  if (rule.before !== undefined) parts.push(`before ${JSON.stringify(rule.before)}`);
  if (rule.folder !== undefined) parts.push(rule.folder === "" ? "(bare)" : rule.folder);
  return parts.join(" ");
}

// makerFolders returns the folders of the release .claude/ that the maker folder carries: the maker rules that name a folder and no
// file and no text before the marker.
export function makerFolders(config) {
  return config.rules
    .filter((rule) => rule.kind === "maker" && rule.file === undefined && rule.before === undefined)
    .map((rule) => rule.folder);
}
