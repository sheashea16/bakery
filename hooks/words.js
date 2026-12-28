const wrappers = ["wake", "relay", "coordinator-relay", "task-notification", "agent-message", "session-context", "system-note", "system-reminder"];

// In a project thread the person's message arrives wrapped, next to messages that are not theirs.
// "typed" is what they wrote here. "passedOn" is what another Claude quotes from them, which never approves anything.
export function readWords(prompt) {
  const { blocks, left } = split(prompt);
  if (!blocks.length || left) return { typed: [prompt], passedOn: [] };
  const within = (...tags) => blocks.filter(({ tag }) => tags.includes(tag)).map(({ body }) => body);
  return {
    typed: within("wake").flatMap((body) => inside(body, "message", { trigger: "true", from: "human", trust: "principal" })).map((text) => unescape(text).trim()).filter(Boolean),
    passedOn: within("relay", "coordinator-relay").flatMap((body) => inside(body.replace(/<note>[\s\S]*<\/note>/, ""), "cited", { author: "user" })).map(unindent).filter(Boolean),
  };
}

// Only a wake has its text escaped. Anything else can hold a fake end, so it runs until its last one.
function split(prompt) {
  const blocks = [];
  let left = prompt.trim();
  for (;;) {
    const [start, tag] = left.match(/^<([\w-]+)\b[^>]*>/) ?? [];
    const end = `</${tag}>`;
    const at = tag === "wake" ? left.indexOf(end) : left.lastIndexOf(end);
    if (!wrappers.includes(tag) || at < 0) return { blocks, left };
    blocks.push({ tag, body: left.slice(start.length, at) });
    left = left.slice(at + end.length).trim();
  }
}

function inside(text, tag, wanted) {
  return [...text.matchAll(new RegExp(`<${tag}\\b([^>]*)>([\\s\\S]*?)</${tag}>`, "g"))]
    .filter(([, attributes]) => Object.entries(wanted).every(([name, value]) => new RegExp(`\\s${name}="${value}"`).test(attributes)))
    .map(([, , body]) => body);
}

function unindent(text) {
  const lines = text.replace(/^\s*\n/, "").trimEnd().split("\n");
  const shared = Math.min(...lines.filter((line) => line.trim()).map((line) => line.match(/^ */)[0].length));
  return lines.map((line) => line.slice(shared)).join("\n").trim();
}

const signs = { "&lt;": "<", "&gt;": ">", "&quot;": '"', "&#34;": '"', "&#39;": "'", "&amp;": "&" };
const unescape = (text) => text.replace(/&(lt|gt|quot|#34|#39|amp);/g, (sign) => signs[sign]);
