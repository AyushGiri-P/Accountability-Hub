# Accountability Hub

A collaborative project management platform for student teams. Create projects, assign tasks, track progress, submit work with evidence, and review contributions to encourage fair workload distribution.

## Tech Stack

- Next.js 16
- React 19
- TypeScript
- Tailwind CSS
- Prisma ORM
- SQLite

## Project Structure

```text
accountability-hub/
├── database/        # SQLite schema and migrations
├── docs/            # Project documentation
├── infrastructure/  # Database backup scripts
├── public/          # Static assets
└── src/
    ├── app/         # Pages, layouts and API routes
    ├── components/  # Reusable UI components
    ├── modules/     # Core application features
    ├── lib/         # Utilities, validation and auth
    ├── services/    # Database services
    ├── integrations/# External service integrations
    ├── intelligence/# Activity and contribution analysis
    ├── types/       # TypeScript types
    └── hooks/       # Custom React hooks
```

## Getting Started

### Prerequisites

- Node.js 20.12 or newer
- npm

### Installation

1. Clone the repository:

```bash
git clone https://github.com/AyushGiri-P/Accountability-Hub.git
cd Accountability-Hub
```

2. Install dependencies:

```bash
npm install
```

3. Create a `.env` file in the project root with the following variables:

```env
DATABASE_URL="file:./app.db"
AUTH_SECRET="your-secret-key"
CREDENTIALS_ENCRYPTION_KEY="your-32-byte-encryption-key"
```

Generate your own secure keys; do not use the example values in a real deployment.

4. Generate the Prisma client and initialize the database:

```bash
npm run db:generate
npm run db:deploy
```

5. Start the development server:

```bash
npm run dev
```

Open [http://localhost:3000](http://localhost:3000) in your browser.

## Useful Commands

| Command | Purpose |
|---|---|
| `npm run dev` | Start development server |
| `npm run build` | Build for production |
| `npm run lint` | Run ESLint |
| `npm run typecheck` | Check TypeScript |
| `npm run db:studio` | Open Prisma Studio |

---

**Accountability Hub** — Making teamwork more transparent and accountable.
