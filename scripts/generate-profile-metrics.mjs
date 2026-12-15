import { mkdir, readFile, writeFile } from "node:fs/promises";
import { dirname, resolve } from "node:path";

import {
  buildProfileSnapshot,
  createContributionRange,
  fetchPrivateLanguageAggregate,
  fetchProfileUser,
  parseRepositoryNames,
  resolveSnapshotDate,
  resolveUsername,
} from "./lib/profile-data.mjs";
import {
  renderAllAssets,
  renderSelectedWorkMarkdown,
} from "./lib/render-assets.mjs";

const README_START = "<!-- HORIZON:SELECTED-WORK:START -->";
const README_END = "<!-- HORIZON:SELECTED-WORK:END -->";

async function updateReadmeSection(markdown) {
  if (process.env.PROFILE_README_OUTPUT === "none") return null;
  const readmePath = resolve(process.env.PROFILE_README_OUTPUT || "README.md");
  let content;
  try {
    content = await readFile(readmePath, "utf8");
  } catch {
    return null;
  }
  const startIndex = content.indexOf(README_START);
  const endIndex = content.indexOf(README_END);
  if (startIndex === -1 || endIndex === -1 || endIndex < startIndex) {
    throw new Error("README is missing the HORIZON selected-work markers.");
  }
  const next = `${content.slice(0, startIndex + README_START.length)}\n${markdown}\n${content.slice(endIndex)}`;
  if (next === content) return null;
  await writeFile(readmePath, next, "utf8");
  return readmePath;
}

const username = resolveUsername();
const now = resolveSnapshotDate();
const { from, to } = createContributionRange(now);
const user = fetchProfileUser({ username, from, to });
const privateAggregate = fetchPrivateLanguageAggregate({
  username,
  token: process.env.PROFILE_AGGREGATE_TOKEN,
});
const preferredRepositoryNames = parseRepositoryNames(
  process.env.PROFILE_FEATURED_REPOSITORIES,
);
const snapshot = buildProfileSnapshot(user, {
  username,
  preferredRepositoryNames,
  privateAggregate,
});
const assetsDir = resolve(process.env.PROFILE_ASSETS_DIR || "assets");
const files = renderAllAssets(snapshot).map((file) => ({
  ...file,
  path: resolve(assetsDir, file.path.replace(/^assets\//, "")),
}));

await Promise.all(
  files.map(async (file) => {
    await mkdir(dirname(file.path), { recursive: true });
    await writeFile(file.path, file.content, "utf8");
  }),
);

const selectedWork = renderSelectedWorkMarkdown(snapshot.featuredRepositories);
const updatedReadme = await updateReadmeSection(selectedWork);

console.log(
  `Generated ${files.length} HORIZON assets for ${username}: ${snapshot.featuredRepositories
    .map((repository) => repository.name)
    .join(", ") || "no featured repositories"}. Private aggregate: ${
    snapshot.privateAggregateIncluded ? "included" : "unavailable"
  }.${
    updatedReadme ? ` Updated ${updatedReadme}.` : ""
  }`,
);
