# The Feed Lies - Backend API

A production-ready backend for "The Feed Lies" - a real-time truth/lie guessing game with streaks, battles, leaderboards, creator rooms, and tokenized rewards.

## 🚀 Features

- **Real-time Gameplay**: Socket.io integration for live battles and events
- **Authentication**: Magic link and wallet signature authentication
- **Scoring System**: Time-decayed points with difficulty and streak multipliers
- **Battle System**: 1v1 real-time battles with ELO ratings
- **Rewards System**: XP, loot boxes, and tokenized rewards
- **Content Moderation**: AI-generated and community-submitted fake content
- **Admin Dashboard**: Feature flags, analytics, and content management

## 🛠 Tech Stack

- **Node.js + TypeScript**
- **NestJS** (modules, DI, guards, pipes)
- **PostgreSQL + Prisma ORM**
- **Redis** (sessions, rate limits, streak caches, queues)
- **Socket.io** (real-time events)
- **BullMQ** (background jobs)
- **Zod** (input validation)
- **JWT** (authentication)
- **Winston** (structured logging)
- **Vitest** (testing)
- **OpenAPI/Swagger** (documentation)

## 📋 Prerequisites

- Node.js 18+
- PostgreSQL 15+
- Redis 7+
- Docker & Docker Compose (optional)

## 🚀 Quick Start

### 1. Clone and Install

```bash
git clone <repository-url>
cd feedoflies-backend
npm install
```

### 2. Environment Setup

```bash
cp env.example .env
```

Edit `.env` with your configuration:

```env
DATABASE_URL="postgresql://username:password@localhost:5432/feedoflies?schema=public"
REDIS_URL="redis://localhost:6379"
JWT_SECRET="your-super-secret-jwt-key"
MAGIC_LINK_SECRET="your-magic-link-secret"
FEED_NEWSAPI_KEY="your-newsapi-key"
OPENAI_API_KEY="your-openai-api-key"
```

### 3. Database Setup

```bash
# Generate Prisma client
npm run prisma:generate

# Run migrations
npm run prisma:migrate

# Seed the database
npm run prisma:seed
```

### 4. Start Development Server

```bash
npm run start:dev
```

The API will be available at `http://localhost:3000`
Swagger documentation at `http://localhost:3000/docs`

## 🐳 Docker Setup

```bash
# Start all services
docker-compose up -d

# View logs
docker-compose logs -f app

# Stop services
docker-compose down
```

## 📚 API Documentation

### Authentication

- `POST /auth/magic-link/send` - Send magic link
- `GET /auth/magic-link/verify` - Verify magic link
- `POST /auth/wallet/connect` - Connect wallet
- `GET /auth/me` - Get current user
- `POST /auth/logout` - Logout

### Game Mechanics

- `GET /feed/next` - Get next feed items
- `POST /guessing/guess` - Make a guess
- `POST /battles/create` - Create battle
- `POST /battles/join` - Join battle
- `GET /battles/active` - Get active battles

### Rewards

- `POST /rewards/loot-box/open` - Open loot box
- `POST /rewards/daily-checkin` - Daily check-in
- `GET /rewards/achievements` - Get achievements

### Moderation

- `GET /moderation/pending` - Get pending items
- `POST /moderation/verify/:id` - Verify item
- `GET /moderation/stats` - Moderation stats

### Admin

- `GET /admin/dashboard` - Admin dashboard
- `GET /admin/analytics` - Analytics data
- `POST /admin/feature-flags` - Update feature flags

## 🎮 Game Rules

### Scoring Algorithm

- **Base Points**: 10 × difficulty level
- **Speed Multiplier**: 1.0 + max(0, (7000 - latencyMs)/7000) × 0.5
- **Streak Multiplier**: min(2.5, 1 + currentStreak × 0.05)
- **Final XP**: round(base × speed × streak)

### Battle System

- 5 rounds per battle
- 7 seconds per round
- ELO rating system
- Token staking (optional)

### Streak System

- Correct guesses increase streak
- Wrong guesses reset streak
- Streak multipliers up to 2.5x
- Daily streak reset

## 🧪 Testing

```bash
# Run all tests
npm test

# Run tests in watch mode
npm run test:watch

# Run tests with coverage
npm run test:cov

# Run e2e tests
npm run test:e2e
```

## 📊 Database Schema

### Core Models

- **User**: Profile, stats, inventory
- **FeedItem**: News, tweets, clips with truth classification
- **Guess**: User guesses with scoring metadata
- **Battle**: 1v1 battles with rounds and scoring
- **LootBox**: Reward system with rarity tiers
- **Verification**: Content moderation records

### Key Relationships

- User → UserStats (1:1)
- User → UserInventory (1:1)
- User → Guess (1:many)
- User → Battle (1:many, as player A or B)
- FeedItem → Verification (1:1)
- FeedItem → Guess (1:many)

## 🔧 Development

### Project Structure

```
src/
├── common/           # Shared modules
│   ├── database/     # Prisma service
│   ├── redis/        # Redis service
│   └── socket/       # Socket.io gateway
├── modules/          # Feature modules
│   ├── auth/         # Authentication
│   ├── users/        # User management
│   ├── feed/         # Content ingestion
│   ├── guessing/     # Game mechanics
│   ├── battles/      # Battle system
│   ├── rewards/      # Rewards & loot
│   ├── moderation/   # Content moderation
│   └── admin/        # Admin functions
└── main.ts           # Application entry point
```

### Adding New Features

1. Create module in `src/modules/`
2. Add DTOs with Zod validation
3. Implement service logic
4. Add controller endpoints
5. Write tests
6. Update documentation

### Code Style

- Use TypeScript strict mode
- Follow NestJS conventions
- Write comprehensive tests
- Use Zod for validation
- Document all public APIs

## 🚀 Deployment

### Production Checklist

- [ ] Set secure JWT secrets
- [ ] Configure production database
- [ ] Set up Redis cluster
- [ ] Configure external APIs
- [ ] Set up monitoring
- [ ] Configure rate limiting
- [ ] Set up logging
- [ ] Run migrations
- [ ] Seed initial data

### Environment Variables

```env
NODE_ENV=production
DATABASE_URL=postgresql://...
REDIS_URL=redis://...
JWT_SECRET=secure-secret
MAGIC_LINK_SECRET=secure-secret
FEED_NEWSAPI_KEY=your-key
OPENAI_API_KEY=your-key
SOLANA_RPC_URL=https://...
```

## 📈 Monitoring

- **Health Checks**: `/health`
- **Metrics**: Prometheus-compatible endpoints
- **Logs**: Structured JSON logging
- **Errors**: Sentry integration ready

## 🤝 Contributing

1. Fork the repository
2. Create a feature branch
3. Make your changes
4. Add tests
5. Submit a pull request

## 📄 License

This project is licensed under the MIT License.

## 🆘 Support

For support, please open an issue or contact the development team.

---

**Built with ❤️ for The Feed Lies**
