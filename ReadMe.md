This repository is a read-only mirror of a private repository.

Source is available for reading; all rights reserved (see `License.txt`).
Issues and pull requests are not monitored.

## ReUseVU

ReUseVU is a marketplace for Vanderbilt students: buy and sell pre-loved
items, find off-campus housing and subleases, and check lost and found.
Listings are gathered from student GroupMe groups, classified with an LLM,
and indexed for search. Sign-in is limited to verified `@vanderbilt.edu`
addresses. It runs at <https://reusevu.com/>.

## Layout

This is a pnpm and Turborepo monorepo.

| Path                    | What it is                                                                                               |
| ----------------------- | -------------------------------------------------------------------------------------------------------- |
| `apps/backend`          | Fastify API plus BullMQ workers for ingestion, polling and search indexing (MongoDB, Redis, Meilisearch) |
| `apps/platform`         | Next.js app for browsing and posting listings                                                            |
| `apps/landing`          | Next.js marketing site                                                                                   |
| `packages/shared-types` | TypeScript types shared by the apps                                                                      |

## Configuration

Each app documents the environment variables it reads in its own
`.env.example`. Secrets are supplied through the environment and are not part
of this repository.
