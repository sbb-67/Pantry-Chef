# Workspace

## Overview

pnpm workspace monorepo using TypeScript. Each package manages its own dependencies.

## Stack

- **Monorepo tool**: pnpm workspaces
- **Node.js version**: 24
- **Package manager**: pnpm
- **TypeScript version**: 5.9
- **API framework**: Express 5
- **Database**: PostgreSQL + Drizzle ORM
- **Validation**: Zod (`zod/v4`), `drizzle-zod`
- **API codegen**: Orval (from OpenAPI spec)
- **Build**: esbuild (CJS bundle)
- **AI**: OpenAI via Replit AI Integrations (gpt-5-mini)
- **Mobile**: Expo (React Native) with Expo Router

## Structure

```text
artifacts-monorepo/
├── artifacts/              # Deployable applications
│   ├── api-server/         # Express API server
│   └── recipe-app/         # Expo mobile app
├── lib/                    # Shared libraries
│   ├── api-spec/           # OpenAPI spec + Orval codegen config
│   ├── api-client-react/   # Generated React Query hooks
│   ├── api-zod/            # Generated Zod schemas from OpenAPI
│   ├── db/                 # Drizzle ORM schema + DB connection
│   ├── integrations-openai-ai-server/  # OpenAI server package
│   └── integrations-openai-ai-react/   # OpenAI React package
├── scripts/                # Utility scripts
├── pnpm-workspace.yaml     # pnpm workspace
├── tsconfig.base.json      # Shared TS options
├── tsconfig.json           # Root TS project references
└── package.json            # Root package with hoisted devDeps
```

## Features

- **Ingredient-based recipe generation**: User lists available ingredients; AI creates meals using ONLY those ingredients (plus water)
- **Daily meal plan**: Meals are distributed across the day to hit the calorie goal (not just one meal = full goal)
- **Save & rate recipes**: Recipes can be saved to the database and rated 1-5 stars
- **Nutritional goals**: User sets daily calorie target and meals-per-day; calories are split proportionally across meals
- **3 screens**: Generate (home), Saved (library), Profile (goals)

## Database Schema

- `recipes` table: id, name, mealType, calories, protein, carbs, fat, ingredients (jsonb), instructions (jsonb), prepTime, cookTime, rating, savedAt
- `profile` table: id, dailyCalorieGoal, mealsPerDay, updatedAt

## API Routes

- `POST /api/recipes/generate` — generate meal plan from ingredients + calorie goal
- `GET /api/recipes` — get all saved recipes
- `POST /api/recipes/save` — save a recipe
- `DELETE /api/recipes/:id` — delete a saved recipe
- `POST /api/recipes/:id/rate` — rate a saved recipe
- `GET /api/profile` — get user profile
- `PUT /api/profile` — update profile

## TypeScript & Composite Projects

Every package extends `tsconfig.base.json` which sets `composite: true`. The root `tsconfig.json` lists all packages as project references.

Run codegen: `pnpm --filter @workspace/api-spec run codegen`
Push DB schema: `pnpm --filter @workspace/db run push-force`
