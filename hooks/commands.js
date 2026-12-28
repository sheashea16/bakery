const onlyText = /^(cat|head|tail|less|grep|rg|jq|diff|ls|wc|stat|echo|printf|cd|pwd|true|for \w+ in|done|git (add|commit|diff|log|show|status|grep|blame|ls-files)(?!.*--output))(\s|$)/s;

// A search, a commit message or a note can name a command without running it. Anything less clear counts as running it.
export function onlyNames(command) {
  return split(command)?.every((part) => onlyText.test(part)) ?? false;
}

export function writesTo(command, file) {
  return command.split(file).slice(0, -1).some((before) => />[>|]?\s*("[^"]*|'[^']*|\S*)$/.test(before));
}

// Cuts a line of shell into its commands, or gives null for anything that can hide another command.
function split(command) {
  const parts = [""];
  let rest = command.trim();
  while (rest) {
    const [note, , , sameLine] = rest.match(/^<<-?[ \t]*(["'])(\w+)\1([^\n]*)\n(?:[\s\S]*?\n)?[ \t]*\2(?=\n|$)/) ?? [];
    const [text] = rest.match(/^(?:\\[\s\S]|'[^']*'|"(?:\\[\s\S]|[^"\\$`]|\$(?!\())*"|[^\\'"`$<>()#;&|\n]+|\$(?![('"])|&>|>&\d?|>>?\|?)/) ?? [];
    const [end] = rest.match(/^(?:&&|\|\||[;&|\n])\s*(?:do\s)?/) ?? [];
    if (note) rest = sameLine + rest.slice(note.length);
    else if (text) parts.push(parts.pop() + text);
    else if (end) parts.push("");
    else return null;
    if (!note) rest = rest.slice((text ?? end).length);
  }
  return parts.map((part) => part.trim()).filter(Boolean);
}
