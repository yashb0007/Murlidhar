# Project structure

The project separates user-facing routes, UI, server logic, database assets, and documentation.

```text
src/
├── app/                    Next.js pages and thin API route adapters
├── frontend/
│   ├── components/ui/      Shared reusable interface components
│   ├── features/           Customer, counter, and owner screens
│   └── state/              Store and API client code
├── backend/
│   ├── api/                Server-side HTTP handler implementations
│   └── server/             Database, authorization, validation, sessions
└── shared/                 Shared types and menu data

database/
├── postgres/               Local Docker PostgreSQL setup
├── supabase/               Supabase config, migrations, and seed data
└── tests/                  SQL tests

docs/
├── product/                Requirements and PRD
├── design/                 Design system and prompts
├── architecture/           Application architecture
├── database/               Database behavior and schema
├── api/                    API contracts
├── setup/                  Local and Supabase setup
├── testing/                Test and QA documentation
├── security/               Authentication and security
├── integrations/           MCP and external integrations
├── development/            Feature development guidance
├── operations/             Runbooks, agents, implementation, and debugging
└── reference/              Original architecture and design source files

scripts/                    Provisioning, migration, testing, and mock API utilities
tests/                      Node API and integration tests
public/                     Static public assets
```

- `README.md` - project entry point and quick start.
- `GEMINI.md` - project-specific engineering and business rules.
- `.agents/skills/` - repository-local agent skills; `skills/` is not duplicated here.
- Root configuration files remain at the root because Next.js, TypeScript, ESLint, Tailwind, PostCSS, npm, and Vercel discover them there.

Keep API route adapters in `src/app/api/` because the Next.js App Router discovers
handlers there. They should only re-export implementations from `src/backend/api/`.
Never import backend modules into client components or expose the database
connection string to browser code.
