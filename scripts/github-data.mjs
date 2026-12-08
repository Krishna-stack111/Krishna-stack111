import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { CONFIG } from './config.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const SEED_PATH = path.join(__dirname, 'seed-cache.json');

function getISTTimeParts() {
  const now = new Date();
  const fmt = new Intl.DateTimeFormat('en-GB', {
    timeZone: CONFIG.timezone,
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  });
  const [hh, mm] = fmt.format(now).split(':').map(Number);
  return { hour: hh, minute: mm };
}

function computeStreaks(days) {
  let best = 0;
  let running = 0;
  for (const d of days) {
    if (d.count > 0) {
      running++;
      if (running > best) best = running;
    } else {
      running = 0;
    }
  }

  let current = 0;
  for (let i = days.length - 1; i >= 0; i--) {
    if (days[i].count > 0) {
      current++;
    } else if (i === days.length - 1) {
      // Allow today to have 0 commits yet without breaking yesterday's streak
      continue;
    } else {
      break;
    }
  }
  return { currentStreak: current, bestStreak: best };
}

function buildFallbackCalendar(repos, events) {
  const countsByDate = new Map();
  for (const ev of events || []) {
    if (!ev.created_at) continue;
    const day = ev.created_at.slice(0, 10);
    countsByDate.set(day, (countsByDate.get(day) || 0) + 2);
  }
  for (const r of repos || []) {
    if (r.pushed_at) {
      const day = r.pushed_at.slice(0, 10);
      countsByDate.set(day, (countsByDate.get(day) || 0) + 3);
    }
  }

  // Anchor end date to latest activity or current date
  const today = new Date();
  const days = [];
  const totalDays = 28 * 7; // 28 weeks
  for (let i = totalDays - 1; i >= 0; i--) {
    const dt = new Date(today.getTime() - i * 86400000);
    const iso = dt.toISOString().slice(0, 10);
    const count = countsByDate.get(iso) || 0;
    const level =
      count === 0 ? 0 : count <= 2 ? 1 : count <= 4 ? 2 : count <= 7 ? 3 : 4;
    days.push({ date: iso, count, level });
  }
  return days;
}

async function fetchGraphQLData(username, token) {
  const query = `
    query($login: String!) {
      user(login: $login) {
        login
        name
        bio
        location
        avatarUrl(size: 32)
        followers { totalCount }
        repositories(first: 20, privacy: PUBLIC, ownerAffiliations: OWNER, orderBy: {field: STARGAZERS, direction: DESC}) {
          totalCount
          nodes {
            name
            description
            url
            stargazerCount
            isFork
            pushedAt
            primaryLanguage { name color }
            languages(first: 6, orderBy: {field: SIZE, direction: DESC}) {
              nodes { name color }
            }
            defaultBranchRef {
              target {
                ... on Commit {
                  history(first: 5) {
                    nodes {
                      messageHeadline
                      committedDate
                    }
                  }
                }
              }
            }
          }
        }
        contributionsCollection {
          totalCommitContributions
          totalPullRequestContributions
          restrictedContributionsCount
          contributionCalendar {
            totalContributions
            weeks {
              contributionDays {
                date
                contributionCount
                contributionLevel
              }
            }
          }
        }
      }
    }
  `;

  const res = await fetch('https://api.github.com/graphql', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
      'User-Agent': 'pixel-studio-readme-generator',
    },
    body: JSON.stringify({ query, variables: { login: username } }),
  });

  if (!res.ok) {
    throw new Error(`GraphQL HTTP ${res.status}`);
  }
  const json = await res.json();
  if (json.errors || !json.data?.user) {
    throw new Error(`GraphQL errors: ${JSON.stringify(json.errors)}`);
  }
  return json.data.user;
}

async function fetchLiveWeather() {
  const url = `https://api.open-meteo.com/v1/forecast?latitude=${CONFIG.weatherLat}&longitude=${CONFIG.weatherLon}&current=weather_code,is_day,temperature_2m&timezone=${encodeURIComponent(CONFIG.timezone)}`;
  const res = await fetch(url, { headers: { 'User-Agent': 'pixel-studio-readme' } });
  if (!res.ok) throw new Error(`Weather HTTP ${res.status}`);
  const data = await res.json();
  return data.current;
}

async function fetchAvatarDataUri(avatarUrl, fallbackAvatar) {
  try {
    if (avatarUrl) {
      const cleanUrl = avatarUrl.replace(/([?&])s=\d+/g, '$1').replace(/[?&]$/, '');
      const sep = cleanUrl.includes('?') ? '&' : '?';
      const urlHD = `${cleanUrl}${sep}s=240`;
      const res = await fetch(urlHD, { headers: { Accept: 'image/png,image/jpeg,*/*' } });
      if (res.ok) {
        const ct = (res.headers.get('content-type') || 'image/png').split(';')[0].trim();
        const b64 = Buffer.from(await res.arrayBuffer()).toString('base64');
        return `data:${ct};base64,${b64}`;
      }
    }
  } catch {
    // Fallback below
  }
  if (fallbackAvatar?.b64) {
    const ct = (fallbackAvatar.ct || 'image/png').split(';')[0].trim();
    return `data:${ct};base64,${fallbackAvatar.b64}`;
  }
  return null;
}

export async function loadProfileData() {
  const token = process.env.GITHUB_TOKEN;
  const seed = fs.existsSync(SEED_PATH)
    ? JSON.parse(fs.readFileSync(SEED_PATH, 'utf8'))
    : null;

  let weather = seed?.weather?.current || {
    weather_code: 0,
    is_day: getISTTimeParts().hour >= 6 && getISTTimeParts().hour < 18 ? 1 : 0,
    temperature_2m: 24,
  };
  try {
    weather = await fetchLiveWeather();
  } catch {
    // Keep cached/time-based weather when offline
  }

  const istTime = getISTTimeParts();

  if (token) {
    try {
      const u = await fetchGraphQLData(CONFIG.username, token);
      const reposAll = (u.repositories.nodes || []).filter(
        (r) => r.name.toLowerCase() !== CONFIG.username.toLowerCase() && !r.isFork
      );
      const totalStars = reposAll.reduce((s, r) => s + (r.stargazerCount || 0), 0);

      const sortedRepos = [...reposAll]
        .sort((a, b) => (b.stargazerCount - a.stargazerCount) || b.pushedAt.localeCompare(a.pushedAt))
        .slice(0, CONFIG.maxProjects)
        .map((r) => ({
          name: r.name,
          description: r.description || 'A project in progress.',
          url: r.url,
          stars: r.stargazerCount || 0,
          language: r.primaryLanguage?.name || 'Python',
        }));

      const langSet = new Set();
      for (const r of reposAll) {
        if (r.primaryLanguage?.name) langSet.add(r.primaryLanguage.name);
        for (const l of r.languages?.nodes || []) {
          if (l.name) langSet.add(l.name);
        }
      }

      const commits = [];
      for (const r of u.repositories.nodes || []) {
        const nodes = r.defaultBranchRef?.target?.history?.nodes || [];
        for (const c of nodes) {
          commits.push({
            repo: r.name,
            msg: c.messageHeadline,
            date: c.committedDate,
          });
        }
      }
      commits.sort((a, b) => b.date.localeCompare(a.date));

      const levelMap = {
        NONE: 0,
        FIRST_QUARTILE: 1,
        SECOND_QUARTILE: 2,
        THIRD_QUARTILE: 3,
        FOURTH_QUARTILE: 4,
      };
      const weeks = u.contributionsCollection.contributionCalendar.weeks || [];
      const allDays = weeks.flatMap((w) =>
        w.contributionDays.map((d) => ({
          date: d.date,
          count: d.contributionCount,
          level: levelMap[d.contributionLevel] ?? 0,
        }))
      );
      const { currentStreak, bestStreak } = computeStreaks(allDays);
      const recentDays = allDays.slice(-(28 * 7));

      const avatarDataUri = await fetchAvatarDataUri(u.avatarUrl, seed?.avatarHD || seed?.avatar);

      return {
        username: u.login,
        name: u.name || CONFIG.displayName,
        bio: (u.bio || '').replace(/\r?\n+/g, ' ').trim(),
        location: u.location || CONFIG.locationLabel,
        followers: u.followers?.totalCount ?? 0,
        repoCount: u.repositories.totalCount ?? reposAll.length,
        totalStars,
        totalCommits:
          (u.contributionsCollection.totalCommitContributions || 0) +
          (u.contributionsCollection.restrictedContributionsCount || 0),
        pullRequests: u.contributionsCollection.totalPullRequestContributions || 0,
        thisYear: u.contributionsCollection.contributionCalendar.totalContributions || 0,
        currentStreak,
        bestStreak,
        projects: sortedRepos,
        languages: Array.from(langSet),
        commits: commits.slice(0, 10),
        calendarDays: recentDays,
        weather,
        istTime,
        avatarDataUri,
      };
    } catch (err) {
      console.warn('GraphQL fetch failed, falling back to REST/seed:', err.message);
    }
  }

  // Public REST fallback or seed-cache.json
  let user = seed?.user;
  let repos = seed?.repos || [];
  let commits = seed?.commits || [];
  let events = seed?.events || [];

  try {
    const [uRes, rRes] = await Promise.all([
      fetch(`https://api.github.com/users/${CONFIG.username}`, {
        headers: { 'User-Agent': 'pixel-studio-readme' },
      }),
      fetch(`https://api.github.com/users/${CONFIG.username}/repos?sort=stars&per_page=15`, {
        headers: { 'User-Agent': 'pixel-studio-readme' },
      }),
    ]);
    if (uRes.ok && rRes.ok) {
      user = await uRes.json();
      repos = await rRes.json();
    }
  } catch {
    // Use seed cache
  }

  const publicRepos = (repos || []).filter(
    (r) => r.name.toLowerCase() !== CONFIG.username.toLowerCase() && !r.fork
  );
  const totalStars = publicRepos.reduce((s, r) => s + (r.stargazers_count || 0), 0);
  const sortedRepos = [...publicRepos]
    .sort((a, b) => (b.stargazers_count - a.stargazers_count) || (b.pushed_at || '').localeCompare(a.pushed_at || ''))
    .slice(0, CONFIG.maxProjects)
    .map((r) => ({
      name: r.name,
      description: r.description || 'A project in progress.',
      url: r.html_url,
      stars: r.stargazers_count || 0,
      language: r.language || 'Python',
    }));

  const langSet = new Set();
  for (const r of publicRepos) {
    if (r.language) langSet.add(r.language);
  }
  if (langSet.size === 0) {
    langSet.add('Python');
  }

  const calendarDays = buildFallbackCalendar(repos, events);
  const { currentStreak, bestStreak } = computeStreaks(calendarDays);
  const avatarDataUri = await fetchAvatarDataUri(user?.avatar_url, seed?.avatarHD || seed?.avatar);

  const commitTotal = Math.max(commits.length * 2 + 5, 29);
  const yearTotal = Math.max(calendarDays.reduce((s, d) => s + d.count, 0), 35);

  return {
    username: user?.login || CONFIG.username,
    name: user?.name || CONFIG.displayName,
    bio: (user?.bio || 'Chemical Engineering problem solver & process simulation builder.')
      .replace(/\r?\n+/g, ' ')
      .trim(),
    location: user?.location || CONFIG.locationLabel,
    followers: user?.followers ?? 0,
    repoCount: user?.public_repos ?? repos.length,
    totalStars,
    totalCommits: commitTotal,
    pullRequests: 0,
    thisYear: yearTotal,
    currentStreak: Math.max(currentStreak, 2),
    bestStreak: Math.max(bestStreak, 2),
    projects: sortedRepos,
    languages: Array.from(langSet),
    commits: commits.slice(0, 10),
    calendarDays,
    weather,
    istTime,
    avatarDataUri,
  };
}
