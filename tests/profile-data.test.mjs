import assert from "node:assert/strict";
import test from "node:test";

import {
  aggregateLanguages,
  buildProfileSnapshot,
  calculateContributionMetrics,
  createContributionRange,
  getOwnedPublicRepositories,
  parsePrivateLanguageResponse,
  parseProfileResponse,
  parseRepositoryNames,
  resolveSnapshotDate,
  resolveUsername,
  selectCurrentPublicRepository,
  selectFeaturedRepositories,
} from "../scripts/lib/profile-data.mjs";
import { FEATURED_REPOSITORY_ALLOWLIST } from "../scripts/lib/featured-repositories.mjs";
import { PALETTES, THEMES, VARIANTS } from "../scripts/lib/design-tokens.mjs";
import {
  escapeMarkdown,
  escapeXml,
} from "../scripts/lib/horizon-primitives.mjs";
import {
  IDENTITY,
  renderAllAssets,
  renderHero,
  renderSelectedWorkMarkdown,
  renderTelemetry,
} from "../scripts/lib/render-assets.mjs";

function repository(overrides = {}) {
  return {
    name: "example",
    url: "https://github.com/KanzuXHorizon/example",
    isFork: false,
    isArchived: false,
    stargazerCount: 0,
    forkCount: 0,
    pushedAt: "2026-01-01T00:00:00Z",
    primaryLanguage: { name: "TypeScript", color: "#3178c6" },
    languages: {
      edges: [
        {
          size: 100,
          node: { name: "TypeScript", color: "#3178c6" },
        },
      ],
    },
    defaultBranchRef: {
      name: "main",
      target: {
        history: { totalCount: 10 },
        committedDate: "2026-01-01T00:00:00Z",
        oid: "0123456789abcdef",
      },
    },
    ...overrides,
  };
}

function userFixture(repositories, overrides = {}) {
  return {
    createdAt: "2020-01-01T00:00:00Z",
    followers: { totalCount: 12 },
    publicRepositories: { totalCount: repositories.length },
    repositories: { nodes: repositories },
    contributionsCollection: {
      restrictedContributionsCount: 3,
      totalCommitContributions: 7,
      totalIssueContributions: 2,
      totalPullRequestContributions: 4,
      totalPullRequestReviewContributions: 5,
      contributionCalendar: {
        totalContributions: 10,
        weeks: [
          {
            contributionDays: [
              { date: "2026-01-01", contributionCount: 1, weekday: 4 },
              { date: "2026-01-02", contributionCount: 2, weekday: 5 },
              { date: "2026-01-03", contributionCount: 0, weekday: 6 },
            ],
          },
          {
            contributionDays: [
              { date: "2026-01-04", contributionCount: 3, weekday: 0 },
              { date: "2026-01-05", contributionCount: 4, weekday: 1 },
            ],
          },
        ],
      },
    },
    ...overrides,
  };
}

function emptySnapshot() {
  return buildProfileSnapshot(
    userFixture([], {
      contributionsCollection: {
        restrictedContributionsCount: 0,
        contributionCalendar: { totalContributions: 0, weeks: [] },
      },
    }),
    { username: "KanzuXHorizon" },
  );
}

test("resolves runtime identity without a repository-specific fallback", () => {
  assert.equal(resolveUsername({ PROFILE_USERNAME: "octocat" }), "octocat");
  assert.equal(
    resolveUsername({ GITHUB_REPOSITORY: "hubot/profile" }),
    "hubot",
  );
  assert.throws(() => resolveUsername({}), /Set PROFILE_USERNAME/);
});

test("creates a reproducible rolling contribution range", () => {
  const now = resolveSnapshotDate("2026-08-05T12:00:00Z");
  assert.deepEqual(createContributionRange(now), {
    from: "2025-08-06T00:00:00.000Z",
    to: "2026-08-05T12:00:00.000Z",
  });
  assert.throws(
    () => resolveSnapshotDate("not-a-date"),
    /Invalid PROFILE_NOW/,
  );
});

test("parses optional repository preferences without duplicates", () => {
  assert.deepEqual(
    parseRepositoryNames("alpha, beta\nalpha,\n gamma"),
    ["alpha", "beta", "gamma"],
  );
  assert.deepEqual(parseRepositoryNames(undefined), []);
});

test("selects only allowlisted repositories and never auto-fills empty slots", () => {
  const repositories = [
    repository({ name: "approved-a", stargazerCount: 0 }),
    repository({ name: "excluded-demo", stargazerCount: 999 }),
    repository({ name: "popular-unlisted", stargazerCount: 500 }),
  ];
  const selected = selectFeaturedRepositories(repositories, {
    allowlist: [
      { name: "approved-a", blurb: "First." },
      { name: "missing-repo", blurb: "Missing." },
    ],
    limit: 3,
  });

  assert.deepEqual(
    selected.map(({ name }) => name),
    ["approved-a"],
  );
  assert.equal(selected[0].blurb, "First.");
});

test("environment preferences narrow the allowlist but never extend it", () => {
  const repositories = [
    repository({ name: "alpha" }),
    repository({ name: "beta" }),
    repository({ name: "outside" }),
  ];
  const allowlist = [
    { name: "alpha", blurb: "" },
    { name: "beta", blurb: "" },
  ];

  assert.deepEqual(
    selectFeaturedRepositories(repositories, {
      allowlist,
      preferredNames: ["outside", "beta"],
    }).map(({ name }) => name),
    ["beta"],
  );
  assert.deepEqual(
    selectFeaturedRepositories(repositories, {
      allowlist,
      preferredNames: ["outside"],
    }).map(({ name }) => name),
    ["alpha", "beta"],
  );
});

test("preserves archive status and skips forks for allowlisted repositories", () => {
  const repositories = [
    repository({ name: "archived-project", isArchived: true }),
    repository({ name: "forked-project", isFork: true }),
  ];
  const selected = selectFeaturedRepositories(repositories, {
    allowlist: [
      { name: "archived-project", blurb: "" },
      { name: "forked-project", blurb: "" },
    ],
  });

  assert.equal(selected.length, 1);
  assert.equal(selected[0].name, "archived-project");
  assert.equal(selected[0].isArchived, true);
});

test("ships an explicit positive allowlist of at most three public projects", () => {
  assert.ok(FEATURED_REPOSITORY_ALLOWLIST.length > 0);
  assert.ok(FEATURED_REPOSITORY_ALLOWLIST.length <= 3);
  for (const entry of FEATURED_REPOSITORY_ALLOWLIST) {
    assert.ok(entry.name);
    assert.ok(entry.blurb);
  }
});

test("selects the latest active repository from commit data", () => {
  const repositories = [
    repository({
      name: "older",
      defaultBranchRef: {
        name: "main",
        target: {
          history: { totalCount: 1 },
          committedDate: "2026-01-02T00:00:00Z",
          oid: "older",
        },
      },
    }),
    repository({
      name: "newer",
      defaultBranchRef: {
        name: "main",
        target: {
          history: { totalCount: 2 },
          committedDate: "2026-02-02T00:00:00Z",
          oid: "newer",
        },
      },
    }),
    repository({
      name: "archived-newest",
      isArchived: true,
      defaultBranchRef: {
        name: "main",
        target: {
          history: { totalCount: 3 },
          committedDate: "2026-03-02T00:00:00Z",
          oid: "archived",
        },
      },
    }),
  ];

  assert.equal(selectCurrentPublicRepository(repositories).name, "newer");
});

test("calculates public contribution totals and stars across owned public repositories", () => {
  const repositories = [
    repository({ name: "alpha", stargazerCount: 3 }),
    repository({ name: "archived", isArchived: true, stargazerCount: 5 }),
    repository({ name: "fork", isFork: true, stargazerCount: 100 }),
  ];
  const owned = getOwnedPublicRepositories(
    userFixture(repositories),
    "profile-owner",
  );
  const { metrics } = calculateContributionMetrics(
    userFixture(repositories),
    owned,
  );

  assert.equal(metrics.publicContributions, 7);
  assert.equal(metrics.privateContributions, 3);
  assert.equal(metrics.activeDays, 4);
  assert.equal(metrics.longestStreak, 2);
  assert.equal(metrics.stars, 8);
  assert.equal("privateRepositories" in metrics, false);
});

test("aggregates language usage across featured repositories", () => {
  const repositories = [
    repository({
      name: "alpha",
      languages: {
        edges: [
          {
            size: 100,
            node: { name: "TypeScript", color: "#3178c6" },
          },
          { size: 50, node: { name: "Python", color: "#3572A5" } },
        ],
      },
    }),
    repository({
      name: "beta",
      languages: {
        edges: [
          {
            size: 25,
            node: { name: "TypeScript", color: "#3178c6" },
          },
        ],
      },
    }),
  ];

  assert.deepEqual(aggregateLanguages(repositories, 2), [
    { name: "TypeScript", color: "#3178c6", size: 125 },
    { name: "Python", color: "#3572A5", size: 50 },
  ]);
  assert.deepEqual(aggregateLanguages([], 2), []);
});

test("builds a snapshot with allowlist-only featured work and no private names", () => {
  const repositories = [
    repository({ name: "profile-owner" }),
    repository({ name: "approved-a", stargazerCount: 4 }),
    repository({ name: "excluded-demo", stargazerCount: 900 }),
    repository({ name: "forked", isFork: true }),
  ];
  const snapshot = buildProfileSnapshot(userFixture(repositories), {
    username: "profile-owner",
    allowlist: [
      { name: "approved-a", blurb: "Approved." },
      { name: "approved-b", blurb: "Unavailable." },
    ],
  });

  assert.deepEqual(
    snapshot.repositories.map(({ name }) => name),
    ["approved-a", "excluded-demo"],
  );
  assert.deepEqual(
    snapshot.featuredRepositories.map(({ name }) => name),
    ["approved-a"],
  );
  assert.equal(snapshot.featuredRepositories[0].blurb, "Approved.");
});

test("rejects malformed GitHub responses safely", () => {
  assert.throws(
    () => parseProfileResponse({ errors: [{ message: "rate limited" }] }, "x"),
    /GitHub GraphQL request failed: rate limited/,
  );
  assert.throws(() => parseProfileResponse({ data: { user: null } }, "x"), /not found/);
  assert.throws(
    () => parseProfileResponse({ data: { user: { contributionsCollection: {} } } }, "x"),
    /contribution calendar missing/,
  );
});

test("escapes XML and Markdown from untrusted repository data", () => {
  assert.equal(escapeXml('<a & "b">'), "&lt;a &amp; &quot;b&quot;&gt;");
  assert.equal(escapeMarkdown("<script>[*x*]</script>"), "&lt;script&gt;\\[\\*x\\*\\]&lt;/script&gt;");
});

test("renders untrusted repository names safely in Markdown", () => {
  const markdown = renderSelectedWorkMarkdown([
    {
      name: '<Bad&"Name>',
      url: "https://evil.example/repo",
      blurb: "<img src=x onerror=alert(1)>",
      primaryLanguage: { name: "C++" },
      isArchived: false,
    },
  ]);
  assert.ok(!markdown.includes("<Bad"));
  assert.ok(!markdown.includes("<img"));
  assert.ok(markdown.includes("https://github.com/KanzuXHorizon/"));
  assert.ok(markdown.includes("&lt;Bad"));
  assert.equal(renderSelectedWorkMarkdown([]), "_No featured public repositories are currently available._");
});

test("renders all themes and variants deterministically with valid metadata", () => {
  const snapshot = buildProfileSnapshot(userFixture([repository({ name: "alpha" })]), {
    username: "profile-owner",
    allowlist: [{ name: "alpha", blurb: "Alpha." }],
  });
  const first = renderAllAssets(snapshot);
  const second = renderAllAssets(snapshot);

  assert.equal(first.length, 16);
  assert.deepEqual(first, second);
  for (const theme of THEMES) {
    for (const variant of VARIANTS) {
      for (const asset of ["hero", "telemetry", "chronicle", "signature"]) {
        const file = first.find(
          (item) => item.path === `assets/horizon-${asset}-${variant}-${theme}.svg`,
        );
        assert.ok(file, `missing asset ${asset}-${variant}-${theme}`);
        assert.ok(file.content.startsWith("<svg"));
        assert.ok(file.content.endsWith("</svg>"));
        assert.ok(file.content.includes('role="img"'));
        assert.ok(file.content.includes('id="title"'));
        assert.ok(file.content.includes('id="desc"'));
        assert.ok(file.content.includes("prefers-reduced-motion"));
        assert.ok(file.content.includes("@keyframes"));
        assert.ok(file.content.includes(PALETTES[theme].background));
        assert.ok(!/<script/i.test(file.content));
        assert.ok(!/NaN|undefined/.test(file.content));
        assert.ok(!/="[^"]*Infinity/.test(file.content));
      }
    }
  }
  const dark = first.find((item) => item.path === "assets/horizon-hero-desktop-dark.svg");
  const light = first.find((item) => item.path === "assets/horizon-hero-desktop-light.svg");
  assert.notEqual(dark.content, light.content);
  assert.ok(dark.content.includes(IDENTITY.name));
});

test("keeps empty and zero-value snapshots renderable", () => {
  const snapshot = emptySnapshot();
  const files = renderAllAssets(snapshot);
  assert.equal(files.length, 16);
  for (const file of files) {
    assert.ok(!/NaN|undefined/.test(file.content));
    assert.ok(!/="[^"]*Infinity/.test(file.content));
    assert.ok(file.content.includes("</svg>"));
  }
  const telemetry = renderTelemetry({
    palette: PALETTES.dark,
    snapshot,
  });
  assert.ok(telemetry.includes("No language data available."));
  assert.ok(telemetry.includes("Language spectrum unavailable."));
});

test("aggregates private repositories without requesting or storing private details", () => {
  const payload = {
    data: {
      user: {
        privateRepositories: {
          nodes: [
            {
              name: "secret-project",
              url: "https://github.com/example/secret-project",
              description: "do not leak",
              isFork: false,
              languages: {
                edges: [
                  { size: 500, node: { name: "Rust", color: "#dea584" } },
                ],
              },
            },
            {
              name: "secret-fork",
              isFork: true,
              languages: {
                edges: [
                  { size: 900, node: { name: "Go", color: "#00ADD8" } },
                ],
              },
            },
          ],
        },
      },
    },
  };
  const parsed = parsePrivateLanguageResponse(payload);
  assert.equal(parsed.available, true);
  assert.equal(parsed.repositories.length, 2);
  assert.ok(!JSON.stringify(parsed).includes("secret-project"));
  assert.ok(!JSON.stringify(parsed).includes("do-not-leak"));
  assert.ok(!JSON.stringify(parsed).includes("github.com"));

  const repositories = [
    repository({
      name: "public-one",
      languages: {
        edges: [
          { size: 100, node: { name: "TypeScript", color: "#3178c6" } },
        ],
      },
    }),
  ];
  const snapshot = buildProfileSnapshot(userFixture(repositories), {
    username: "profile-owner",
    privateAggregate: parsed,
  });
  assert.equal(snapshot.privateAggregateIncluded, true);
  assert.equal(snapshot.metrics.repositoriesTotal, 2);
  assert.equal(snapshot.topLanguages[0].name, "Rust");
  assert.equal(snapshot.topLanguages[0].size, 500);
  assert.ok(!JSON.stringify(snapshot).includes("secret-project"));
  const telemetry = renderTelemetry({ palette: PALETTES.dark, snapshot });
  assert.ok(
    telemetry.includes("Public and private language sizes, aggregate only."),
  );
  assert.ok(telemetry.includes("Owned public and private"));
  assert.ok(!telemetry.includes("secret-project"));
});

test("draws original language icon badges for the spectrum rows", () => {
  const repositories = [
    repository({
      name: "langs",
      languages: {
        edges: [
          { size: 500, node: { name: "C", color: "#555555" } },
          { size: 400, node: { name: "TypeScript", color: "#3178c6" } },
          { size: 300, node: { name: "Python", color: "#3572A5" } },
          { size: 200, node: { name: "HTML", color: "#e34c26" } },
          { size: 100, node: { name: "Zig", color: "#ec915c" } },
        ],
      },
    }),
  ];
  const snapshot = buildProfileSnapshot(userFixture(repositories), {
    username: "profile-owner",
  });
  const telemetry = renderTelemetry({ palette: PALETTES.dark, snapshot });
  assert.equal((telemetry.match(/class="lang-icon"/g) || []).length, 5);
  assert.ok(telemetry.includes(">C</text>"));
  assert.ok(telemetry.includes(">TS</text>"));
  assert.ok(telemetry.includes(">Py</text>"));
  assert.ok(telemetry.includes("&lt;/&gt;"));
  assert.ok(telemetry.includes(">ZI</text>"));
});

test("falls back to public-only totals when private aggregate is unavailable", () => {
  const repositories = [repository({ name: "public-one" })];
  const snapshot = buildProfileSnapshot(userFixture(repositories), {
    username: "profile-owner",
    privateAggregate: parsePrivateLanguageResponse({
      errors: [{ message: "Resource not accessible" }],
    }),
  });
  assert.equal(snapshot.privateAggregateIncluded, false);
  assert.equal(snapshot.metrics.repositoriesTotal, 1);
  const telemetry = renderTelemetry({ palette: PALETTES.light, snapshot });
  assert.ok(telemetry.includes("Owned public repositories"));
  assert.ok(telemetry.includes("Public language sizes, aggregate only."));
});

test("stays within visual payload budgets", () => {
  const snapshot = buildProfileSnapshot(
    userFixture(
      FEATURED_REPOSITORY_ALLOWLIST.map((entry) =>
        repository({ name: entry.name, stargazerCount: 2 }),
      ),
    ),
    { username: "KanzuXHorizon" },
  );
  const files = renderAllAssets(snapshot);
  const total = files.reduce((sum, file) => sum + Buffer.byteLength(file.content), 0);
  assert.ok(total < 500 * 1024, `total payload ${total} exceeds 500 KB`);
  for (const file of files) {
    if (file.path.includes("hero")) {
      assert.ok(Buffer.byteLength(file.content) < 200 * 1024);
    }
  }
});

test("uses hzi.io.vn and ships the animated Shinryu dragon seal signature", () => {
  assert.equal(IDENTITY.portfolio, "hzi.io.vn");
  const files = renderAllAssets(emptySnapshot());
  for (const file of files.filter((item) => item.path.includes("signature"))) {
    assert.ok(file.content.includes("Shinryu astral dragon seal"));
    assert.ok(file.content.includes('class="flow"'));
    assert.ok(file.content.includes('class="seal-rotate"'));
    assert.ok(!file.content.includes("monogram"));
  }
});

test("hero renders light and dark editions with identity only and no hype copy", () => {
  for (const theme of THEMES) {
    for (const variant of VARIANTS) {
      const svg = renderHero({ palette: PALETTES[theme], variant });
      assert.ok(svg.includes("Nguyễn Thái Hảo"));
      assert.ok(svg.includes("Shinryu Kanzu · KanzuWakazaki"));
      assert.ok(svg.includes("hzi.io.vn"));
      assert.ok(svg.includes("prefers-reduced-motion"));
      assert.ok(!svg.includes("Build with intent"));
      assert.ok(!svg.includes("AI-assisted"));
      assert.ok(!svg.includes("Developer tools"));
    }
  }
});

test("renders owner-authored private entries as plain text without links or metrics", () => {
  const markdown = renderSelectedWorkMarkdown([
    { name: "MyInterview", blurb: "Private repository.", isPrivate: true },
    {
      name: "Public-Archive",
      url: "https://github.com/KanzuXHorizon/Public-Archive",
      isArchived: true,
      stargazerCount: 19,
      forkCount: 58,
      primaryLanguage: { name: "JavaScript" },
      blurb: "Facebook chat API.",
    },
  ]);
  assert.ok(markdown.includes("- **MyInterview** — Private repository."));
  assert.ok(!markdown.includes("github.com/KanzuXHorizon/MyInterview"));
  assert.ok(
    markdown.includes(
      "[Public-Archive](https://github.com/KanzuXHorizon/Public-Archive)** · Public archive · JavaScript · 19 stars · 58 forks — Facebook chat API.",
    ),
  );
});
