import { PALETTES, THEMES } from "./design-tokens.mjs";
import {
  backgroundDefs,
  defineAssets,
  eclipseMarkup,
  escapeMarkdown,
  escapeXml,
  formatNumber,
  heatLevel,
  dragonSealMarkup,
  starField,
  svgOpen,
  truncate,
} from "./horizon-primitives.mjs";

export const IDENTITY = {
  name: "Nguyễn Thái Hảo",
  aliases: "Shinryu Kanzu · KanzuWakazaki",
  edition: "HORIZON — QUIET INFINITY",
  portfolio: "hzi.io.vn",
  username: "KanzuXHorizon",
};

const MONTHS = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "May",
  "Jun",
  "Jul",
  "Aug",
  "Sep",
  "Oct",
  "Nov",
  "Dec",
];

function monthLabels(days, { startX, endX, y, fontSize, palette, minGap = 24, anchor = "start" }) {
  if (!days.length || days.length < 2) return "";
  const labels = [];
  let previousMonth = -1;
  let previousX = -Infinity;
  const span = endX - startX;
  const count = days.length;
  for (let index = 0; index < count; index += 1) {
    const date = new Date(`${days[index].date}T00:00:00Z`);
    const month = date.getUTCMonth();
    if (month === previousMonth) continue;
    previousMonth = month;
    const x = startX + (index / Math.max(1, count - 1)) * span;
    if (x - previousX < minGap && labels.length > 0) continue;
    previousX = x;
    labels.push(
      `<text x="${x.toFixed(1)}" y="${y}" text-anchor="${anchor}" font-size="${fontSize}" fill="${palette.muted}">${MONTHS[month]}</text>`,
    );
  }
  return labels.join("");
}

function monthLabelsGrid(weeks, { startX, stepX, y, fontSize, palette, minGap = 24 }) {
  const labels = [];
  let previousMonth = -1;
  let previousX = -Infinity;
  for (let weekIndex = 0; weekIndex < weeks.length; weekIndex += 1) {
    const firstDay = weeks[weekIndex]?.contributionDays?.[0];
    if (!firstDay) continue;
    const date = new Date(`${firstDay.date}T00:00:00Z`);
    const month = date.getUTCMonth();
    if (month === previousMonth) continue;
    previousMonth = month;
    const x = startX + weekIndex * stepX;
    if (x - previousX < minGap && labels.length > 0) continue;
    previousX = x;
    labels.push(
      `<text x="${x.toFixed(1)}" y="${y}" font-size="${fontSize}" fill="${palette.muted}">${MONTHS[month]}</text>`,
    );
  }
  return labels.join("");
}

function calendarGrid(weeks, { palette, startX, startY, step, cell, showWeekdays = true }) {
  const cells = [];
  for (let weekIndex = 0; weekIndex < weeks.length; weekIndex += 1) {
    for (const day of weeks[weekIndex].contributionDays || []) {
      const level = heatLevel(day.contributionCount);
      const x = startX + weekIndex * step;
      const y = startY + (day.weekday || 0) * step;
      const delay = (-((weekIndex / 53) * 12)).toFixed(2);
      cells.push(
        `<rect x="${x.toFixed(1)}" y="${y.toFixed(1)}" width="${cell}" height="${cell}" rx="${(cell * 0.22).toFixed(2)}" fill="${palette.heat[level]}"${
          level === 4
            ? ` class="peak" style="animation-delay:${delay}s"`
            : ""
        }/>`,
      );
    }
  }
  const weekdayLabels = showWeekdays
    ? [
        [1, "M"],
        [3, "W"],
        [5, "F"],
      ]
        .map(
          ([weekday, label]) =>
            `<text x="${(startX - 10).toFixed(1)}" y="${(startY + weekday * step + cell * 0.78).toFixed(1)}" text-anchor="end" font-size="9" fill="${palette.muted}">${label}</text>`,
        )
        .join("")
    : "";
  return `${weekdayLabels}${cells.join("")}`;
}

function heatLegend({ palette, x, y, fontSize = 9.5 }) {
  const squares = palette.heat
    .map(
      (color, index) =>
        `<rect x="${x + 34 + index * 12}" y="${y - 8}" width="8" height="8" rx="2" fill="${color}"/>`,
    )
    .join("");
  return `<text x="${x}" y="${y}" font-size="${fontSize}" fill="${palette.muted}">Less</text>${squares}<text x="${x + 34 + palette.heat.length * 12 + 4}" y="${y}" font-size="${fontSize}" fill="${palette.muted}">More</text>`;
}

const LANGUAGE_GLYPHS = {
  c: "C",
  "c++": "C++",
  "c#": "C#",
  typescript: "TS",
  javascript: "JS",
  python: "Py",
  html: "</>",
  css: "{}",
  scss: "S",
  rust: "Rs",
  go: "Go",
  nix: "N",
  shell: ">_",
  bash: ">_",
  powershell: "PS",
  sql: "DB",
  plpgsql: "PG",
  java: "J",
  kotlin: "Kt",
  swift: "Sw",
  php: "P",
  ruby: "Rb",
  lua: "Lu",
  dart: "Dt",
  vue: "V",
  svelte: "Sv",
  r: "R",
};

function languageGlyph(name) {
  const key = String(name || "").trim().toLowerCase();
  if (LANGUAGE_GLYPHS[key]) return LANGUAGE_GLYPHS[key];
  const compact = String(name || "?")
    .replace(/[^\p{L}\p{N}+#]/gu, "")
    .slice(0, 2)
    .toUpperCase();
  return compact || "?";
}

function languageIconMarkup(language, { palette, x, y }) {
  const color = String(language.color || palette.champagne);
  const glyph = languageGlyph(language.name);
  const fontSize = glyph.length >= 3 ? 6.9 : glyph.length === 2 ? 8.4 : 10;
  return `<g class="lang-icon">
  <rect x="${x}" y="${y - 13}" width="18" height="18" rx="4.5" fill="${escapeXml(color)}" fill-opacity=".2" stroke="${escapeXml(color)}" stroke-opacity=".72" stroke-width="1"/>
  <text x="${x + 9}" y="${(y - 2.2).toFixed(1)}" text-anchor="middle" font-size="${fontSize}" font-weight="700" fill="${palette.ivory}">${escapeXml(glyph)}</text>
</g>`;
}

function languageRows(topLanguages, { palette, x, width, startY, gap, nameSize, shareSize, trackHeight = 4 }) {
  if (!topLanguages.length) {
    return {
      markup: `<text x="${x}" y="${startY + 14}" font-size="${nameSize}" fill="${palette.muted}">Language spectrum unavailable.</text>`,
      endY: startY + 24,
    };
  }
  const total = Math.max(
    1,
    topLanguages.reduce((sum, language) => sum + language.size, 0),
  );
  const opacities = [0.95, 0.76, 0.58, 0.44, 0.34];
  const rows = topLanguages
    .map((language, index) => {
      const y = startY + index * gap;
      const percentage = (language.size / total) * 100;
      const barWidth = Math.max(8, (percentage / 100) * width);
      return `<g>
  ${languageIconMarkup(language, { palette, x, y })}
  <text x="${x + 27}" y="${y}" font-size="${nameSize}" font-weight="600" fill="${palette.ivory}">${escapeXml(truncate(language.name, 22))}</text>
  <text x="${x + width}" y="${y}" text-anchor="end" font-size="${shareSize}" fill="${palette.muted}">${formatNumber(percentage, 1)}%</text>
  <rect x="${x}" y="${y + 10}" width="${width}" height="${trackHeight}" rx="${trackHeight / 2}" fill="${palette.faint}" fill-opacity=".45"/>
  <rect x="${x}" y="${y + 10}" width="${barWidth.toFixed(1)}" height="${trackHeight}" rx="${trackHeight / 2}" fill="${palette.languageTint}" fill-opacity="${opacities[index] ?? 0.3}"/>
</g>`;
    })
    .join("");
  return {
    markup: rows,
    endY: startY + (topLanguages.length - 1) * gap + 10 + trackHeight,
  };
}

export function renderHero({ palette, variant = "desktop" }) {
  if (variant === "mobile") {
    const width = 440;
    const height = 560;
    const eclipse = eclipseMarkup({
      palette,
      cx: 220,
      cy: 152,
      radius: 58,
      orbitA: 128,
      orbitB: 154,
    });
    const stars = starField({
      palette,
      seed: 4107,
      count: 28,
      width,
      height,
      regions: [{ x0: 16, y0: 300, x1: 424, y1: 510 }],
      circles: [{ cx: 220, cy: 152, r: 150 }],
      maxOpacity: 0.5,
    });
    return `${svgOpen({
      width,
      height,
      title: `${IDENTITY.name} — HORIZON — Quiet Infinity`,
      description: "An animated solar eclipse above the name Nguyễn Thái Hảo and his aliases Shinryu Kanzu and KanzuWakazaki.",
    })}
<defs>${backgroundDefs(palette)}<style>${defineAssets(palette)}</style></defs>
<rect width="${width}" height="${height}" fill="url(#background)"/>
<path d="M0 508 C 110 486 240 502 330 494 C 380 488 414 494 440 484 L440 560 L0 560 Z" fill="${palette.backgroundSoft}" fill-opacity=".7"/>
<path d="M0 508 C 110 486 240 502 330 494 C 380 488 414 494 440 484" fill="none" stroke="${palette.champagne}" stroke-opacity=".18" class="shimmer"/>
${stars}
${eclipse}
<text x="220" y="350" text-anchor="middle" font-size="10.5" letter-spacing="2.8" font-weight="600" fill="${palette.champagne}">${escapeXml(IDENTITY.edition)}</text>
<text x="220" y="402" text-anchor="middle" class="serif" font-size="34" fill="${palette.ivory}">${escapeXml(IDENTITY.name)}</text>
<text x="220" y="430" text-anchor="middle" font-size="14.5" fill="${palette.lunar}">${escapeXml(IDENTITY.aliases)}</text>
<path d="M196 450H244" stroke="${palette.champagne}" stroke-width="1.1" stroke-opacity=".85"/>
<text x="220" y="480" text-anchor="middle" font-size="10.5" letter-spacing="2.2" fill="${palette.muted}">${IDENTITY.portfolio}</text>
</svg>`;
  }

  const width = 1200;
  const height = 420;
  const eclipse = eclipseMarkup({
    palette,
    cx: 934,
    cy: 194,
    radius: 82,
    orbitA: 186,
    orbitB: 222,
  });
  const stars = starField({
    palette,
    seed: 20261215,
    count: 34,
    width,
    height,
    regions: [{ x0: 56, y0: 88, x1: 776, y1: 356 }],
    circles: [{ cx: 934, cy: 194, r: 215 }],
    maxOpacity: 0.55,
  });
  return `${svgOpen({
    width,
    height,
    title: `${IDENTITY.name} — HORIZON — Quiet Infinity`,
    description: "An animated solar eclipse on an obsidian horizon with the name Nguyễn Thái Hảo and his aliases Shinryu Kanzu and KanzuWakazaki.",
  })}
<defs>${backgroundDefs(palette)}<style>${defineAssets(palette)}</style></defs>
<rect width="${width}" height="${height}" fill="url(#background)"/>
<path d="M0 372 C 220 342 420 368 640 356 C 860 344 1030 362 1200 324 L1200 420 L0 420 Z" fill="${palette.backgroundSoft}" fill-opacity=".62"/>
<path d="M0 372 C 220 342 420 368 640 356 C 860 344 1030 362 1200 324" fill="none" stroke="${palette.champagne}" stroke-opacity=".16" class="shimmer"/>
${stars}
${eclipse}
<text x="72" y="118" font-size="11.5" letter-spacing="3.4" font-weight="600" fill="${palette.champagne}">${escapeXml(IDENTITY.edition)}</text>
<text x="72" y="196" class="serif" font-size="60" fill="${palette.ivory}">${escapeXml(IDENTITY.name)}</text>
<text x="74" y="234" font-size="19" fill="${palette.lunar}">${escapeXml(IDENTITY.aliases)}</text>
<path d="M74 258H162" stroke="${palette.champagne}" stroke-width="1.2" stroke-opacity=".85"/>
<text x="74" y="288" font-size="11" letter-spacing="2.2" fill="${palette.muted}">${IDENTITY.portfolio}</text>
</svg>`;
}

export function renderTelemetry({ palette, variant = "desktop", snapshot }) {
  const { metrics, weeks, topLanguages } = snapshot;
  const privateIncluded = Boolean(snapshot.privateAggregateIncluded);
  const repositoryTotal =
    metrics.repositoriesTotal ?? metrics.publicRepositories;
  const languageCaption = privateIncluded
    ? "Public and private language sizes, aggregate only."
    : "Public language sizes, aggregate only.";

  if (variant === "mobile") {
    const width = 420;
    const height = 780;
    const stats = [
      [
        "CONTRIBUTIONS · 365 DAYS",
        formatNumber(metrics.contributions),
        `${formatNumber(metrics.publicContributions)} public · ${formatNumber(metrics.privateContributions)} private aggregate`,
      ],
      [
        "STARS EARNED",
        formatNumber(metrics.stars),
        "Across owned public repositories",
      ],
      [
        "REPOSITORIES",
        formatNumber(repositoryTotal),
        privateIncluded
          ? "Owned public and private"
          : "Owned public repositories",
      ],
    ]
      .map(([label, value, note], index) => {
        const y = 96 + index * 66;
        return `<text x="24" y="${y}" font-size="10" letter-spacing="1.8" font-weight="600" fill="${palette.champagne}">${escapeXml(label)}</text>
<text x="396" y="${y + 4}" text-anchor="end" class="serif" font-size="34" fill="${palette.ivory}">${escapeXml(value)}</text>
<text x="24" y="${y + 22}" font-size="11" fill="${palette.muted}">${escapeXml(note)}</text>`;
      })
      .join("");

    const gridStartX = 24;
    const gridStep = 7;
    const gridCell = 5.4;
    const gridStartY = 330;
    const grid = calendarGrid(weeks, {
      palette,
      startX: gridStartX,
      startY: gridStartY,
      step: gridStep,
      cell: gridCell,
      showWeekdays: false,
    });
    const gridMonths = monthLabelsGrid(weeks, {
      startX: gridStartX,
      stepX: gridStep,
      y: 320,
      fontSize: 8,
      palette,
      minGap: 22,
    });
    const gridEndY = gridStartY + 7 * gridStep;
    const languages = languageRows(topLanguages, {
      palette,
      x: 24,
      width: 372,
      startY: 532,
      gap: 36,
      nameSize: 12.5,
      shareSize: 11,
    });
    const captionY = languages.endY + 26;
    const footerRuleY = Math.max(704, captionY + 26);
    const footerY = footerRuleY + 22;
    const finalHeight = Math.max(height, footerY + 24);

    return `${svgOpen({
      width,
      height: finalHeight,
      title: `Engineering telemetry for ${IDENTITY.name}`,
      description: "Mobile view of public GitHub contributions, stars earned, public repositories, contribution calendar and featured-project language spectrum.",
    })}
<defs>${backgroundDefs(palette)}<style>${defineAssets(palette)}</style></defs>
<rect width="${width}" height="${finalHeight}" fill="url(#background)"/>
<text x="24" y="42" font-size="10" letter-spacing="2.6" font-weight="600" fill="${palette.champagne}">01 / ENGINEERING TELEMETRY</text>
<text x="396" y="42" text-anchor="end" font-size="9" letter-spacing="1.6" fill="${palette.muted}">365 DAYS</text>
<path d="M404 32l1.2 3.6 3.6 1.2-3.6 1.2-1.2 3.6-1.2-3.6-3.6-1.2 3.6-1.2z" fill="${palette.champagne}" class="star" transform="translate(-8 -30)"/>
${stats}
<path d="M24 274H396" stroke="${palette.rule}" stroke-opacity=".3" class="shimmer"/>
<text x="24" y="300" font-size="10" letter-spacing="1.8" font-weight="600" fill="${palette.champagne}">CONTRIBUTION CALENDAR</text>
${gridMonths}
${grid}
<text x="24" y="${(gridEndY + 24).toFixed(1)}" font-size="10.5" fill="${palette.muted}">${escapeXml(
      `${formatNumber(metrics.publicContributions)} public · ${formatNumber(metrics.privateContributions)} private aggregate`,
    )}</text>
${heatLegend({ palette, x: 24, y: gridEndY + 42, fontSize: 9 })}
<text x="24" y="${(gridEndY + 62).toFixed(1)}" font-size="9.5" fill="${palette.muted}">Intensity from GitHub daily counts. Private details never shown.</text>
<path d="M24 456H396" stroke="${palette.rule}" stroke-opacity=".3" class="shimmer"/>
<text x="24" y="484" font-size="10" letter-spacing="1.8" font-weight="600" fill="${palette.champagne}">LANGUAGE SPECTRUM</text>
${languages.markup}
<text x="24" y="${captionY.toFixed(1)}" font-size="9.5" fill="${palette.muted}">${escapeXml(
      topLanguages.length ? languageCaption : "No language data available.",
    )}</text>
<path d="M24 ${footerRuleY}H396" stroke="${palette.rule}" stroke-opacity=".3"/>
<text x="24" y="${footerY}" font-size="9" fill="${palette.muted}">Public GitHub data · refreshed daily</text>
<text x="396" y="${footerY}" text-anchor="end" font-size="9" fill="${palette.muted}">${IDENTITY.portfolio}</text>
</svg>`;
  }

  const width = 1200;
  const height = 620;
  const statColumns = [
    [
      "CONTRIBUTIONS · 365 DAYS",
      formatNumber(metrics.contributions),
      `${formatNumber(metrics.publicContributions)} public · ${formatNumber(metrics.privateContributions)} private aggregate`,
    ],
    [
      "STARS EARNED",
      formatNumber(metrics.stars),
      "Across owned public repositories",
    ],
    [
      "REPOSITORIES",
      formatNumber(repositoryTotal),
      privateIncluded
        ? "Owned public and private"
        : "Owned public repositories",
    ],
  ];
  const stats = statColumns
    .map(([label, value, note], index) => {
      const x = 72 + index * 368;
      return `<text x="${x}" y="112" font-size="10.5" letter-spacing="2.2" font-weight="600" fill="${palette.champagne}">${escapeXml(label)}</text>
<text x="${x}" y="176" class="serif" font-size="54" fill="${palette.ivory}">${escapeXml(value)}</text>
<text x="${x}" y="204" font-size="12.5" fill="${palette.muted}">${escapeXml(note)}</text>`;
    })
    .join("");
  const dividers = [408, 776]
    .map(
      (x) =>
        `<path d="M${x} 96V208" stroke="${palette.rule}" stroke-opacity=".22"/>`,
    )
    .join("");

  const gridStartX = 86;
  const gridStep = 12;
  const gridCell = 9.2;
  const gridStartY = 312;
  const grid = calendarGrid(weeks, {
    palette,
    startX: gridStartX,
    startY: gridStartY,
    step: gridStep,
    cell: gridCell,
    showWeekdays: true,
  });
  const gridMonths = monthLabelsGrid(weeks, {
    startX: gridStartX,
    stepX: gridStep,
    y: 302,
    fontSize: 9.5,
    palette,
    minGap: 24,
  });
  const gridEndY = gridStartY + 7 * gridStep;
  const languages = languageRows(topLanguages, {
    palette,
    x: 800,
    width: 328,
    startY: 318,
    gap: 42,
    nameSize: 13,
    shareSize: 12,
  });

  return `${svgOpen({
    width,
    height,
    title: `Engineering telemetry for ${IDENTITY.name}`,
    description: "A compact editorial composition of public GitHub contributions, stars earned, public repositories, a 365-day contribution calendar and a featured-project language spectrum.",
  })}
<defs>${backgroundDefs(palette)}<style>${defineAssets(palette)}</style></defs>
<rect width="${width}" height="${height}" fill="url(#background)"/>
<text x="72" y="58" font-size="11" letter-spacing="3" font-weight="600" fill="${palette.champagne}">01 / ENGINEERING TELEMETRY</text>
<text x="1128" y="58" text-anchor="end" font-size="10.5" letter-spacing="2.2" fill="${palette.muted}">365 DAYS · PUBLIC DATA</text>
<path d="M1142 38l1.4 4.2 4.2 1.4-4.2 1.4-1.4 4.2-1.4-4.2-4.2-1.4 4.2-1.4z" fill="${palette.champagne}" class="star"/>
${stats}
${dividers}
<path d="M72 236H1128" stroke="${palette.rule}" stroke-opacity=".28" class="shimmer"/>
<text x="72" y="274" font-size="10.5" letter-spacing="2.2" font-weight="600" fill="${palette.champagne}">CONTRIBUTION CALENDAR</text>
${gridMonths}
${grid}
<text x="72" y="${(gridEndY + 36).toFixed(1)}" font-size="12" fill="${palette.muted}">${escapeXml(
    `${formatNumber(metrics.publicContributions)} public · ${formatNumber(metrics.privateContributions)} private aggregate`,
  )}</text>
${heatLegend({ palette, x: 600, y: gridEndY + 32, fontSize: 9.5 })}
<text x="72" y="${(gridEndY + 62).toFixed(1)}" font-size="11" fill="${palette.muted}">Intensity from GitHub daily counts. Private repository details are never requested.</text>
<text x="800" y="274" font-size="10.5" letter-spacing="2.2" font-weight="600" fill="${palette.champagne}">LANGUAGE SPECTRUM</text>
${languages.markup}
<text x="800" y="${(languages.endY + 28).toFixed(1)}" font-size="11" fill="${palette.muted}">${escapeXml(
    topLanguages.length ? languageCaption : "No language data available.",
  )}</text>
<path d="M72 574H1128" stroke="${palette.rule}" stroke-opacity=".28" class="shimmer"/>
<text x="72" y="598" font-size="10.5" fill="${palette.muted}">Generated from public GitHub GraphQL data · refreshed daily</text>
<text x="1128" y="598" text-anchor="end" font-size="10.5" fill="${palette.muted}">${IDENTITY.portfolio}</text>
</svg>`;
}

export function renderChronicle({ palette, variant = "desktop", snapshot }) {
  const days = snapshot.days || [];
  if (variant === "mobile") {
    const width = 420;
    const height = 230;
    if (!days.length) {
      return `${svgOpen({ width, height, title: "Celestial Chronicle", description: "Contribution data is currently unavailable." })}
<defs>${backgroundDefs(palette)}<style>${defineAssets(palette)}</style></defs>
<rect width="${width}" height="${height}" fill="url(#background)"/>
<text x="24" y="36" font-size="9.5" letter-spacing="2.4" font-weight="600" fill="${palette.champagne}">CELESTIAL CHRONICLE</text>
<text x="200" y="122" text-anchor="middle" font-size="12" fill="${palette.muted}">Contribution data is currently unavailable.</text>
</svg>`;
    }
    const startX = 20;
    const endX = 400;
    const span = endX - startX;
    const nodeCount = days.length;
    const coords = days.map((day, index) => {
      const t = index / Math.max(1, nodeCount - 1);
      return {
        x: startX + t * span,
        y: 118 + Math.sin(t * Math.PI * 3.2) * 20 + Math.cos(t * Math.PI * 5.1) * 4,
        count: day.contributionCount || 0,
      };
    });
    const activeLines = [];
    for (let index = 0; index < coords.length - 1; index += 1) {
      if (coords[index].count > 0 && coords[index + 1].count > 0) {
        activeLines.push(
          `M${coords[index].x.toFixed(1)} ${coords[index].y.toFixed(1)}L${coords[index + 1].x.toFixed(1)} ${coords[index + 1].y.toFixed(1)}`,
        );
      }
    }
    const radii = [0.42, 0.72, 1.0, 1.34, 1.68, 1.95];
    const nodes = coords
      .map(({ x, y, count }, index) => {
        const level = heatLevel(count);
        const radius = radii[level];
        const fill = level === 0 ? palette.muted : palette.heat[level];
        const opacity = level === 0 ? 0.32 : 0.95;
        const delay = (-((index / nodeCount) * 24)).toFixed(2);
        return `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${radius}" fill="${fill}" fill-opacity="${opacity}"${level > 0 ? ` class="node" style="animation-delay:${delay}s"` : ""}/>`;
      })
      .join("");
    const months = monthLabels(days, {
      startX,
      endX,
      y: 174,
      fontSize: 8.5,
      palette,
      minGap: 26,
    });
    return `${svgOpen({
      width,
      height,
      title: "Celestial Chronicle — contribution constellation",
      description: "An animated constellation of one year of GitHub contributions. Each point is one day in chronological order; size and brightness follow the daily contribution count.",
    })}
<defs>${backgroundDefs(palette)}<style>${defineAssets(palette)}</style></defs>
<rect width="${width}" height="${height}" fill="url(#background)"/>
<text x="24" y="36" font-size="9.5" letter-spacing="2.4" font-weight="600" fill="${palette.champagne}">CELESTIAL CHRONICLE</text>
<text x="396" y="36" text-anchor="end" font-size="8.5" letter-spacing="1.8" fill="${palette.muted}">365 DAYS</text>
<g transform="translate(40 68)"><g class="shooting"><path d="M0 0L22 -8" stroke="${palette.champagne}" stroke-width=".9" stroke-linecap="round" stroke-opacity=".7"/><circle cx="22" cy="-8" r="1.1" fill="${palette.ivory}"/></g></g>
${activeLines.length ? `<path d="${activeLines.join("")}" fill="none" stroke="${palette.champagne}" stroke-opacity=".16" stroke-width=".6"/>` : ""}
${nodes}
${months}
<text x="24" y="208" font-size="9" fill="${palette.muted}">Each point is a day. Intensity from GitHub daily counts.</text>
</svg>`;
  }

  const width = 1200;
  const height = 280;
  if (!days.length) {
    return `${svgOpen({ width, height, title: "Celestial Chronicle", description: "Contribution data is currently unavailable." })}
<defs>${backgroundDefs(palette)}<style>${defineAssets(palette)}</style></defs>
<rect width="${width}" height="${height}" fill="url(#background)"/>
<text x="72" y="58" font-size="11" letter-spacing="3" font-weight="600" fill="${palette.champagne}">CELESTIAL CHRONICLE</text>
<text x="600" y="152" text-anchor="middle" font-size="13" fill="${palette.muted}">Contribution data is currently unavailable.</text>
</svg>`;
  }
  const startX = 72;
  const endX = 1128;
  const span = endX - startX;
  const nodeCount = days.length;
  const coords = days.map((day, index) => {
    const t = index / Math.max(1, nodeCount - 1);
    return {
      x: startX + t * span,
      y: 148 + Math.sin(t * Math.PI * 3.2) * 26 + Math.cos(t * Math.PI * 5.1) * 5,
      count: day.contributionCount || 0,
    };
  });
  const activeLines = [];
  for (let index = 0; index < coords.length - 1; index += 1) {
    if (coords[index].count > 0 && coords[index + 1].count > 0) {
      activeLines.push(
        `M${coords[index].x.toFixed(1)} ${coords[index].y.toFixed(1)}L${coords[index + 1].x.toFixed(1)} ${coords[index + 1].y.toFixed(1)}`,
      );
    }
  }
  const radii = [0.5, 0.95, 1.35, 1.8, 2.35];
  const halos = [];
  const nodes = [];
  coords.forEach(({ x, y, count }, index) => {
    const level = heatLevel(count);
    const radius = radii[level];
    const fill = level === 0 ? palette.muted : palette.heat[level];
    const opacity = level === 0 ? 0.3 : 0.96;
    const delay = (-((index / nodeCount) * 24)).toFixed(2);
    if (level >= 3) {
      halos.push(
        `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${(radius * 3).toFixed(1)}" fill="${palette.heat[level]}" fill-opacity=".14" class="node" style="animation-delay:${delay}s"/>`,
      );
    }
    nodes.push(
      `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${radius}" fill="${fill}" fill-opacity="${opacity}"${level > 0 ? ` class="node" style="animation-delay:${delay}s"` : ""}/>`,
    );
  });
  const months = monthLabels(days, {
    startX,
    endX,
    y: 214,
    fontSize: 9.5,
    palette,
    minGap: 24,
  });
  const stars = starField({
    palette,
    seed: 7719,
    count: 16,
    width,
    height,
    regions: [
      { x0: 56, y0: 34, x1: 1144, y1: 82 },
      { x0: 56, y0: 96, x1: 1144, y1: 198 },
      { x0: 56, y0: 224, x1: 1144, y1: 268 },
    ],
    maxOpacity: 0.36,
    twinkleRatio: 0.6,
  });
  return `${svgOpen({
    width,
    height,
    title: "Celestial Chronicle — contribution constellation",
    description: "An animated constellation of one year of GitHub contributions. Each point is one day in chronological order; size and brightness follow the daily contribution count.",
  })}
<defs>${backgroundDefs(palette)}<style>${defineAssets(palette)}</style></defs>
<rect width="${width}" height="${height}" fill="url(#background)"/>
${stars}
<text x="72" y="58" font-size="11" letter-spacing="3" font-weight="600" fill="${palette.champagne}">CELESTIAL CHRONICLE</text>
<text x="1128" y="58" text-anchor="end" font-size="10" letter-spacing="2" fill="${palette.muted}">ONE YEAR · EACH POINT IS A DAY</text>
<g transform="translate(120 38)"><g class="shooting"><path d="M0 0L32 -11" stroke="${palette.champagne}" stroke-width="1" stroke-linecap="round" stroke-opacity=".7"/><circle cx="32" cy="-11" r="1.3" fill="${palette.ivory}"/></g></g>
${activeLines.length ? `<path d="${activeLines.join("")}" fill="none" stroke="${palette.champagne}" stroke-opacity=".17" stroke-width=".7"/>` : ""}
${halos.join("")}
${nodes.join("")}
${months}
<text x="72" y="256" font-size="10.5" fill="${palette.muted}">Chronology and intensity come from GitHub daily contribution counts.</text>
<text x="1128" y="256" text-anchor="end" font-size="10.5" fill="${palette.muted}">${IDENTITY.portfolio}</text>
</svg>`;
}

export function renderSignature({ palette, variant = "desktop" }) {
  if (variant === "mobile") {
    const width = 420;
    const height = 230;
    const stars = starField({
      palette,
      seed: 901,
      count: 18,
      width,
      height,
      regions: [
        { x0: 130, y0: 20, x1: 290, y1: 148 },
        { x0: 50, y0: 160, x1: 370, y1: 210 },
      ],
      maxOpacity: 0.36,
    });
    return `${svgOpen({ width, height, title: "Shinryu astral dragon seal — HORIZON — Quiet Infinity", description: "An original animated ouroboros dragon seal coiled around a solar eclipse and eight-pointed star, with the HORIZON — Quiet Infinity wordmark and the name Nguyễn Thái Hảo." })}
<defs>${backgroundDefs(palette)}<style>${defineAssets(palette)}</style></defs>
<rect width="${width}" height="${height}" fill="url(#background)"/>
${stars}
<ellipse cx="210" cy="84" rx="132" ry="40" fill="none" stroke="${palette.champagne}" stroke-opacity=".22" class="shimmer" transform="rotate(-12 210 84)"/>
${dragonSealMarkup({ palette, cx: 210, cy: 84, scale: 0.92 })}
<text x="210" y="176" text-anchor="middle" font-size="9" letter-spacing="2.4" fill="${palette.muted}">${escapeXml(IDENTITY.edition)}</text>
<text x="210" y="196" text-anchor="middle" font-size="8.5" letter-spacing="2.2" fill="${palette.champagne}">NGUYỄN THÁI HẢO</text>
</svg>`;
  }
  const width = 1200;
  const height = 230;
  const stars = starField({
    palette,
          seed: 5150,
      count: 28,
    width,
    height,
    regions: [
      { x0: 480, y0: 10, x1: 740, y1: 174 },
      { x0: 280, y0: 190, x1: 920, y1: 222 },
    ],
    maxOpacity: 0.34,
  });
  return `${svgOpen({ width, height, title: "Shinryu astral dragon seal — HORIZON — Quiet Infinity", description: "An original animated ouroboros dragon seal coiled around a solar eclipse and eight-pointed star, with the HORIZON — Quiet Infinity wordmark and the name Nguyễn Thái Hảo." })}
<defs>${backgroundDefs(palette)}<style>${defineAssets(palette)}</style></defs>
<rect width="${width}" height="${height}" fill="url(#background)"/>
${stars}
<ellipse cx="600" cy="92" rx="190" ry="54" fill="none" stroke="${palette.champagne}" stroke-opacity=".2" class="shimmer" transform="rotate(-12 600 92)"/>
${dragonSealMarkup({ palette, cx: 600, cy: 92, scale: 1.28 })}
<text x="600" y="206" text-anchor="middle" font-size="10.5" letter-spacing="3.2" fill="${palette.muted}">${escapeXml(IDENTITY.edition)} · NGUYỄN THÁI HẢO</text>
</svg>`;
}

function safeRepositoryUrl(repository) {
  const encodedName = encodeURIComponent(String(repository.name));
  const expected = `https://github.com/${IDENTITY.username}/${encodedName}`;
  const provided = String(repository.url || "")
    .trim()
    .replace(/\/$/, "");
  if (
    provided.toLowerCase() ===
    `https://github.com/${IDENTITY.username}/${String(repository.name)}`.toLowerCase()
  ) {
    return expected;
  }
  return expected;
}

export function renderSelectedWorkMarkdown(featuredRepositories) {
  if (!featuredRepositories.length) {
    return "_No featured public repositories are currently available._";
  }
  return featuredRepositories
    .map((repository) => {
      const blurb = repository.blurb
        ? ` — ${escapeMarkdown(repository.blurb)}`
        : "";
      if (repository.isPrivate) {
        return `- **${escapeMarkdown(repository.name)}**${blurb}`;
      }
      const url = safeRepositoryUrl(repository);
      const parts = [repository.isArchived ? "Public archive" : "Public"];
      if (repository.primaryLanguage?.name) {
        parts.push(escapeMarkdown(repository.primaryLanguage.name));
      }
      const stars = repository.stargazerCount || 0;
      const forks = repository.forkCount || 0;
      parts.push(`${formatNumber(stars)} ${stars === 1 ? "star" : "stars"}`);
      parts.push(`${formatNumber(forks)} ${forks === 1 ? "fork" : "forks"}`);
      return `- **[${escapeMarkdown(repository.name)}](${url})** · ${parts.join(" · ")}${blurb}`;
    })
    .join("\n");
}

export function renderAllAssets(snapshot) {
  const files = [];
  for (const theme of THEMES) {
    const palette = PALETTES[theme];
    for (const variant of ["desktop", "mobile"]) {
      files.push({
        path: `assets/horizon-hero-${variant}-${theme}.svg`,
        content: renderHero({ palette, variant }),
      });
      files.push({
        path: `assets/horizon-telemetry-${variant}-${theme}.svg`,
        content: renderTelemetry({ palette, variant, snapshot }),
      });
      files.push({
        path: `assets/horizon-chronicle-${variant}-${theme}.svg`,
        content: renderChronicle({ palette, variant, snapshot }),
      });
      files.push({
        path: `assets/horizon-signature-${variant}-${theme}.svg`,
        content: renderSignature({ palette, variant }),
      });
    }
  }
  return files;
}
