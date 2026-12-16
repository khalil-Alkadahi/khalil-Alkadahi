import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');

async function main() {
  const token = process.env.GITHUB_TOKEN;
  if (!token) {
    console.log('GITHUB_TOKEN is not set. Skipping GitHub GraphQL fetch (render.mjs will use sample data if needed).');
    process.exit(0);
  }

  const configPath = path.join(ROOT, 'profile', 'config.json');
  const config = JSON.parse(await fs.readFile(configPath, 'utf8'));
  const username = config.username;

  const query = `
    query($login: String!) {
      user(login: $login) {
        followers {
          totalCount
        }
        contributionsCollection {
          totalCommitContributions
          totalPullRequestContributions
          totalIssueContributions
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
        repositories(first: 100, ownerAffiliations: OWNER, isFork: false, orderBy: { field: STARGAZERS, direction: DESC }) {
          totalCount
          nodes {
            name
            description
            url
            stargazerCount
            forkCount
            primaryLanguage {
              name
              color
            }
            languages(first: 10, orderBy: { field: SIZE, direction: DESC }) {
              edges {
                size
                node {
                  name
                  color
                }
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
      'Authorization': `Bearer ${token}`,
      'Content-Type': 'application/json',
      'User-Agent': 'profile-cards-generator'
    },
    body: JSON.stringify({ query, variables: { login: username } })
  });

  if (!res.ok) {
    const text = await res.text();
    throw new Error(`GitHub GraphQL API error (${res.status}): ${text}`);
  }

  const json = await res.json();
  if (json.errors?.length) {
    throw new Error(`GitHub GraphQL errors: ${JSON.stringify(json.errors)}`);
  }

  const user = json.data?.user;
  if (!user) {
    throw new Error(`User "${username}" not found on GitHub.`);
  }

  const contrib = user.contributionsCollection;
  const repoNodes = user.repositories.nodes || [];

  let stars = 0;
  const langMap = new Map();

  for (const repo of repoNodes) {
    stars += repo.stargazerCount || 0;
    for (const edge of repo.languages?.edges || []) {
      const name = edge.node.name;
      const prev = langMap.get(name) || { name, color: edge.node.color || '#8b949e', size: 0 };
      prev.size += edge.size;
      langMap.set(name, prev);
    }
  }

  const languages = Array.from(langMap.values()).sort((a, b) => b.size - a.size);

  const output = {
    fetchedAt: new Date().toISOString(),
    username,
    stats: {
      commits: contrib.totalCommitContributions + contrib.restrictedContributionsCount,
      pullRequests: contrib.totalPullRequestContributions,
      issues: contrib.totalIssueContributions,
      stars,
      repos: user.repositories.totalCount,
      followers: user.followers.totalCount
    },
    calendar: contrib.contributionCalendar,
    languages,
    repositories: repoNodes.map(r => ({
      name: r.name,
      description: r.description,
      url: r.url,
      stars: r.stargazerCount,
      forks: r.forkCount,
      language: r.primaryLanguage?.name || null,
      languageColor: r.primaryLanguage?.color || null
    }))
  };

  const dataDir = path.join(ROOT, 'profile', 'data');
  await fs.mkdir(dataDir, { recursive: true });
  await fs.writeFile(path.join(dataDir, 'github.json'), JSON.stringify(output, null, 2), 'utf8');
  console.log(`Saved GitHub data for ${username} to profile/data/github.json`);
}

main().catch(err => {
  console.error(err);
  process.exit(1);
});
