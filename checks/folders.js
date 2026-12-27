import path from "node:path";

export function checkFolders(files, config) {
  const problems = [];
  for (const file of files) {
    const folder = path.posix.dirname(file);
    if (file.startsWith(".bakery/")) continue;
    if (folder === ".") {
      if (config.mainFolderFiles.includes(file)) continue;
      problems.push({
        where: file,
        what: "This file is loose in the main folder.",
        why: "Files end up in places that do not make sense when nothing says where they go.",
        fix: `Move it into one of: ${Object.keys(config.folders).join(", ")}.`,
      });
    } else if (!isListed(folder, config.folders)) {
      problems.push({
        where: file,
        what: `${folder}/ is not in the folder list.`,
        why: "New folders should be a decision, not a side effect.",
        fix: `Put it in one of: ${describe(config.folders)}. If a new folder really is right, ask for it with "bakery ask".`,
      });
    }
  }
  return problems;
}

function isListed(folder, folders) {
  return Object.keys(folders).some((name) =>
    name.endsWith("/**") ? `${folder}/`.startsWith(name.slice(0, -2)) : name === folder,
  );
}

function describe(folders) {
  return Object.entries(folders)
    .map(([name, about]) => (about.what ? `${name} (${about.what})` : name))
    .join(", ");
}
