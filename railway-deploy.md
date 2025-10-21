# Railway Deployment Guide

This guide will help you deploy "The Feed Lies" backend to Railway.

## 🚀 Quick Deployment Steps

### 1. Prepare Your Repository

Make sure your code is pushed to a Git repository (GitHub, GitLab, or Bitbucket).

### 2. Connect to Railway

1. Go to [Railway.app](https://railway.app)
2. Sign up/Login with your Git provider
3. Click "New Project"
4. Select "Deploy from GitHub repo" (or your Git provider)
5. Choose your repository

### 3. Add Required Services

Railway will automatically detect your `docker-compose.yml` and create services for:
- **PostgreSQL Database**
- **Redis Cache**
- **Node.js App**

### 4. Configure Environment Variables

In Railway dashboard, go to your project → Variables tab and add:

```env
# Database (Railway will auto-generate this)
DATABASE_URL=${{Postgres.DATABASE_URL}}

# Redis (Railway will auto-generate this)
REDIS_URL=${{Redis.REDIS_URL}}

# JWT Secrets (Generate secure random strings)
JWT_SECRET=your-super-secure-jwt-secret-here
MAGIC_LINK_SECRET=your-super-secure-magic-link-secret-here

# External APIs (Optional - add your keys)
FEED_NEWSAPI_KEY=your-newsapi-key
TWITTER_BEARER_TOKEN=your-twitter-bearer-token
OPENAI_API_KEY=your-openai-api-key

# App Configuration
NODE_ENV=production
PORT=3000
API_PREFIX=api/v1

# Rate Limiting
RATE_LIMIT_TTL=60
RATE_LIMIT_LIMIT=100

# Magic Link
MAGIC_LINK_EXPIRY_MINUTES=15
MAGIC_LINK_FROM_EMAIL=noreply@yourdomain.com

# Socket.io
SOCKET_CORS_ORIGIN=https://your-frontend-domain.com
```

### 5. Deploy

1. Railway will automatically start building and deploying
2. Monitor the build logs in the Railway dashboard
3. Once deployed, you'll get a public URL like `https://your-app-name.railway.app`

### 6. Run Database Migrations

After deployment, you need to run the database migrations:

1. Go to your app service in Railway
2. Click on "Deployments" tab
3. Click on the latest deployment
4. Go to "Logs" tab
5. Run this command in the terminal:

```bash
npx prisma migrate deploy
npx prisma generate
npx prisma db seed
```

### 7. Verify Deployment

Visit your deployed URL:
- **API Health**: `https://your-app-name.railway.app/health`
- **API Docs**: `https://your-app-name.railway.app/docs`
- **API Base**: `https://your-app-name.railway.app/api/v1`

## 🔧 Railway-Specific Configuration

### Custom Domain (Optional)

1. In Railway dashboard, go to your app service
2. Click "Settings" → "Domains"
3. Add your custom domain
4. Update DNS records as instructed

### Environment-Specific Settings

For production, make sure to set:
- `NODE_ENV=production`
- Secure JWT secrets (use Railway's secret generator)
- Proper CORS origins for your frontend
- Rate limiting appropriate for production

### Monitoring

Railway provides:
- **Logs**: Real-time application logs
- **Metrics**: CPU, memory, and network usage
- **Alerts**: Set up alerts for errors and performance

## 🐛 Troubleshooting

### Common Issues

1. **Build Fails**
   - Check Node.js version compatibility
   - Ensure all dependencies are in `package.json`
   - Check build logs for specific errors

2. **Database Connection Issues**
   - Verify `DATABASE_URL` is set correctly
   - Check if PostgreSQL service is running
   - Ensure migrations have been run

3. **Redis Connection Issues**
   - Verify `REDIS_URL` is set correctly
   - Check if Redis service is running

4. **Environment Variables**
   - Ensure all required variables are set
   - Check for typos in variable names
   - Verify values are properly formatted

### Debug Commands

Access your deployed app's terminal in Railway:
```bash
# Check environment variables
env | grep -E "(DATABASE_URL|REDIS_URL|JWT_SECRET)"

# Test database connection
npx prisma db pull

# Check Redis connection
redis-cli -u $REDIS_URL ping

# View application logs
tail -f /app/logs/combined.log
```

## 🔒 Security Considerations

1. **JWT Secrets**: Use strong, random secrets
2. **CORS**: Configure proper origins for production
3. **Rate Limiting**: Adjust limits for production traffic
4. **Database**: Use Railway's managed PostgreSQL
5. **Redis**: Use Railway's managed Redis

## 📊 Performance Optimization

1. **Database Indexing**: Ensure proper indexes on frequently queried fields
2. **Redis Caching**: Leverage Redis for session and cache storage
3. **Connection Pooling**: Prisma handles this automatically
4. **Background Jobs**: BullMQ processes jobs efficiently

## 🔄 CI/CD Integration

Railway automatically deploys on:
- Push to main branch
- Manual deployment triggers
- Pull request previews (if enabled)

## 📈 Scaling

Railway automatically handles:
- **Horizontal scaling**: Multiple instances
- **Load balancing**: Traffic distribution
- **Auto-scaling**: Based on demand

## 🆘 Support

- **Railway Docs**: [docs.railway.app](https://docs.railway.app)
- **Railway Discord**: Community support
- **Railway Status**: [status.railway.app](https://status.railway.app)

---

Once deployed, your backend will be ready for the frontend integration on Lovable! 🎉
