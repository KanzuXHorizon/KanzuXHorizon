import { execFileSync } from "node:child_process";

import { FEATURED_REPOSITORY_ALLOWLIST } from "./featured-repositories.mjs";

const DAY_MS = 86_400_000;
const DEFAULT_FEATURED_LIMIT = 3;
const DEFAULT_LANGUAGE_LIMIT = 5;
const FETCH_TIMEOUT_MS = 30_000;

const PROFILE_QUERY = `query($login:String!,$from:DateTime!,$to:DateTime!){
  user(login:$login){
    createdAt
    followers{totalCount}
    publicRepositories:repositories(privacy:PUBLIC,ownerAffiliations:OWNER){totalCount}
    contributionsCollection(from:$from,to:$to){
      contributionCalendar{
        totalContributions
        weeks{contributionDays{date contributionCount weekday}}
      }
      restrictedContributionsCount
      totalCommitContributions
      totalIssueContributions
      totalPullRequestContributions
      totalPullRequestReviewContributions
    }
    repositories(first:100,privacy:PUBLIC,ownerAffiliations:OWNER,orderBy:{field:PUSHED_AT,direction:DESC}){
      nodes{
        name
        url
        isFork
        isArchived
        stargazerCount
        forkCount
        pushedAt
        primaryLanguage{name color}
        languages(first:10,orderBy:{field:SIZE,direction:DESC}){
          edges{size node{name color}}
        }
        defaultBranchRef{
          name
          target{
            ... on Commit{
              history{totalCount}
              committedDate
              oid
            }
          }
        }
      }
    }
  }
}`;

export function resolveUsername(environment = process.env) {
  const username =
    environment.PROFILE_USERNAME ||
    environment.GITHUB_REPOSITORY_OWNER ||
    environment.GITHUB_REPOSITORY?.split("/")[0];

  if (!username) {
    throw new Error(
      "Set PROFILE_USERNAME or run inside a GitHub Actions repository context.",
    );
  }

  return username;
}

export function resolveSnapshotDate(value = process.env.PROFILE_NOW) {
  const date = value ? new Date(value) : new Date();
  if (Number.isNaN(date.getTime())) {
    throw new Error(`Invalid PROFILE_NOW value: ${value}`);
  }
  return date;
}

export function createContributionRange(now) {
  const fromDate = new Date(now);
  fromDate.setUTCDate(fromDate.getUTCDate() - 364);
  fromDate.setUTCHours(0, 0, 0, 0);

  return {
    from: fromDate.toISOString(),
    to: now.toISOString(),
  };
}

export function parseRepositoryNames(value = "") {
  return [
    ...new Set(
      String(value ?? "")
        .split(/[\n,]/)
        .map((name) => name.trim())
        .filter(Boolean),
    ),
  ];
}

// Private aggregate query. It never requests repository names, descriptions or
// URLs: only fork status and language sizes, so private details cannot leak.
const PRIVATE_LANGUAGE_QUERY = `query($login:String!){
  user(login:$login){
    privateRepositories:repositories(first:100,privacy:PRIVATE,ownerAffiliations:OWNER,orderBy:{field:PUSHED_AT,direction:DESC}){
      nodes{
        isFork
        languages(first:10,orderBy:{field:SIZE,direction:DESC}){
          edges{size node{name color}}
        }
      }
    }
  }
}`;

export function parsePrivateLanguageResponse(payload) {
  if (payload?.errors?.length) return { available: false, repositories: [] };
  const connection = payload?.data?.user?.privateRepositories;
  if (!connection || !Array.isArray(connection.nodes)) {
    return { available: false, repositories: [] };
  }
  // Keep only fork status and languages. Any extra field is dropped.
  return {
    available: true,
    repositories: connection.nodes.filter(Boolean).map((node) => ({
      isFork: Boolean(node.isFork),
      languages: {
        edges: (node.languages?.edges || [])
          .filter((edge) => edge?.node?.name && edge?.size > 0)
          .map((edge) => ({
            size: edge.size,
            node: {
              name: edge.node.name,
              color: edge.node.color || "#94a3b8",
            },
          })),
      },
    })),
  };
}

export function fetchPrivateLanguageAggregate({ username, token } = {}) {
  if (process.env.PROFILE_INCLUDE_PRIVATE === "0") {
    return { available: false, repositories: [] };
  }
  const args = [
    "api",
    "graphql",
    "-f",
    `query=${PRIVATE_LANGUAGE_QUERY}`,
    "-F",
    `login=${username}`,
  ];
  const environment = token
    ? { ...process.env, GH_TOKEN: token }
    : process.env;
  for (let attempt = 1; attempt <= 2; attempt += 1) {
    try {
      const raw = execFileSync("gh", args, {
        encoding: "utf8",
        timeout: FETCH_TIMEOUT_MS,
        maxBuffer: 12 * 1024 * 1024,
        env: environment,
      });
      return parsePrivateLanguageResponse(JSON.parse(raw));
    } catch {
      if (attempt < 2) {
        Atomics.wait(
          new Int32Array(new SharedArrayBuffer(4)),
          0,
          0,
          attempt * 1000,
        );
      }
    }
  }
  // Token cannot read private repositories: fall back to public-only aggregates.
  return { available: false, repositories: [] };
}

export function parseProfileResponse(payload, username) {
  if (payload?.errors?.length) {
    throw new Error(
      `GitHub GraphQL request failed: ${payload.errors
        .map((error) => error.message)
        .join("; ")}`,
    );
  }
  const user = payload?.data?.user;
  if (!user) throw new Error(`GitHub user not found: ${username}`);
  if (!user.contributionsCollection?.contributionCalendar?.weeks) {
    throw new Error(`GitHub contribution calendar missing for: ${username}`);
  }
  return user;
}

export function fetchProfileUser({ username, from, to }) {
  const args = [
    "api",
    "graphql",
    "-f",
    `query=${PROFILE_QUERY}`,
    "-F",
    `login=${username}`,
    "-F",
    `from=${from}`,
    "-F",
    `to=${to}`,
  ];

  let lastError;
  for (let attempt = 1; attempt <= 3; attempt += 1) {
    try {
      const raw = execFileSync("gh", args, {
        encoding: "utf8",
        timeout: FETCH_TIMEOUT_MS,
        maxBuffer: 12 * 1024 * 1024,
      });
      return parseProfileResponse(JSON.parse(raw), username);
    } catch (error) {
      lastError = error;
      if (attempt < 3) {
        Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, attempt * 1000);
      }
    }
  }
  throw lastError;
}

export function getOwnedPublicRepositories(user, username) {
  return (user.repositories?.nodes || []).filter(
    (repository) =>
      repository &&
      !repository.isFork &&
      repository.name.toLowerCase() !== String(username).toLowerCase(),
  );
}

// Positive allowlist selection. No discovery or auto-fill: only allowlisted
// public repositories can be featured, and empty slots stay empty.
// An optional environment preference can narrow the allowlist, never extend it.
export function selectFeaturedRepositories(
  repositories,
  {
    allowlist = FEATURED_REPOSITORY_ALLOWLIST,
    preferredNames = [],
    limit = DEFAULT_FEATURED_LIMIT,
  } = {},
) {
  const byName = new Map(
    (repositories || [])
      .filter((repository) => repository && !repository.isFork)
      .map((repository) => [repository.name.toLowerCase(), repository]),
  );

  const preferred = preferredNames.map((name) => name.toLowerCase());
  const narrowed =
    preferred.length > 0
      ? allowlist.filter((entry) => preferred.includes(entry.name.toLowerCase()))
      : allowlist;
  const entries = narrowed.length > 0 ? narrowed : allowlist;

  const selected = [];
  const seen = new Set();
  for (const entry of entries) {
    const key = entry.name.toLowerCase();
    if (seen.has(key)) continue;
    if (entry.isPrivate) {
      seen.add(key);
      selected.push({
        name: entry.name,
        blurb: entry.blurb || "",
        isPrivate: true,
      });
      continue;
    }
    const repository = byName.get(key);
    if (!repository) continue;
    seen.add(key);
    selected.push({
      ...repository,
      blurb: entry.blurb || "",
    });
  }

  return selected.slice(0, Math.max(0, limit));
}

export function selectCurrentPublicRepository(repositories) {
  return repositories
    .filter(
      (repository) =>
        !repository.isArchived && repository.defaultBranchRef?.target,
    )
    .sort(
      (a, b) =>
        new Date(b.defaultBranchRef.target.committedDate || b.pushedAt) -
        new Date(a.defaultBranchRef.target.committedDate || a.pushedAt),
    )[0];
}

export function calculateContributionMetrics(user, repositories) {
  const contributions = user.contributionsCollection || {};
  const calendar = contributions.contributionCalendar || {};
  const weeks = calendar.weeks || [];
  const days = weeks
    .flatMap((week) => week.contributionDays || [])
    .sort((a, b) => a.date.localeCompare(b.date));
  const totalContributions = calendar.totalContributions || 0;
  const privateContributions = contributions.restrictedContributionsCount || 0;
  const activeDays = days.filter((day) => day.contributionCount > 0).length;
  const busiestDay = days.reduce(
    (best, day) =>
      day.contributionCount > (best?.contributionCount || 0) ? day : best,
    null,
  );

  let longestStreak = 0;
  let currentRun = 0;
  let previousActiveDate = null;
  for (const day of days) {
    if (day.contributionCount <= 0) continue;

    const currentDate = new Date(`${day.date}T00:00:00Z`);
    const gap = previousActiveDate
      ? Math.round((currentDate - previousActiveDate) / DAY_MS)
      : null;
    currentRun = gap === 1 ? currentRun + 1 : 1;
    longestStreak = Math.max(longestStreak, currentRun);
    previousActiveDate = currentDate;
  }

  return {
    weeks,
    days,
    metrics: {
      contributions: totalContributions,
      commits: contributions.totalCommitContributions || 0,
      publicProjects: repositories.length,
      publicRepositories:
        user.publicRepositories?.totalCount ?? repositories.length,
      stars: repositories.reduce(
        (sum, repository) => sum + (repository.stargazerCount || 0),
        0,
      ),
      forks: repositories.reduce(
        (sum, repository) => sum + (repository.forkCount || 0),
        0,
      ),
      followers: user.followers?.totalCount || 0,
      pullRequests: contributions.totalPullRequestContributions || 0,
      reviews: contributions.totalPullRequestReviewContributions || 0,
      issues: contributions.totalIssueContributions || 0,
      privateContributions,
      publicContributions: Math.max(
        0,
        totalContributions - privateContributions,
      ),
      activeDays,
      averagePerWeek: totalContributions / Math.max(1, weeks.length),
      longestStreak,
      busiestDay,
    },
  };
}

export function aggregateLanguages(
  repositories,
  limit = DEFAULT_LANGUAGE_LIMIT,
) {
  const languageTotals = new Map();

  for (const repository of repositories) {
    for (const edge of repository.languages?.edges || []) {
      const name = edge?.node?.name;
      const size = edge?.size || 0;
      if (!name || size <= 0) continue;

      const existing = languageTotals.get(name) || {
        name,
        color: edge.node.color || "#94a3b8",
        size: 0,
      };
      existing.size += size;
      languageTotals.set(name, existing);
    }
  }

  return [...languageTotals.values()]
    .sort((a, b) => b.size - a.size || a.name.localeCompare(b.name))
    .slice(0, Math.max(1, limit));
}

export function buildProfileSnapshot(
  user,
  {
    username,
    allowlist = FEATURED_REPOSITORY_ALLOWLIST,
    preferredRepositoryNames = [],
    featuredLimit = DEFAULT_FEATURED_LIMIT,
    languageLimit = DEFAULT_LANGUAGE_LIMIT,
    privateAggregate = { available: false, repositories: [] },
  },
) {
  const repositories = getOwnedPublicRepositories(user, username);
  const featuredRepositories = selectFeaturedRepositories(repositories, {
    allowlist,
    preferredNames: preferredRepositoryNames,
    limit: featuredLimit,
  });
  const currentPublicRepository = selectCurrentPublicRepository(repositories);
  const { weeks, days, metrics } = calculateContributionMetrics(
    user,
    repositories,
  );

  // Private repositories contribute only to aggregate totals and language
  // sizes. Their names and details are never requested or stored.
  const privateRepositories = (privateAggregate?.repositories || []).filter(
    (repository) => repository && !repository.isFork,
  );
  const privateAggregateIncluded = Boolean(privateAggregate?.available);
  metrics.repositoriesTotal = repositories.length + privateRepositories.length;

  return {
    repositories,
    featuredRepositories,
    currentPublicRepository,
    privateAggregateIncluded,
    topLanguages: aggregateLanguages(
      [...repositories, ...privateRepositories],
      languageLimit,
    ),
    weeks,
    days,
    metrics,
  };
}
