# Production-oriented Dockerfile for Express.js Backend
FROM node:20-alpine AS builder

WORKDIR /app

# Copy package descriptors
COPY package*.json ./

# Install only production dependencies
RUN npm ci --omit=dev && npm cache clean --force

# Production runner stage
FROM node:20-alpine AS runner

WORKDIR /app

# Set production environment
ENV NODE_ENV=production
ENV PORT=5000

# Copy node_modules from builder
COPY --from=builder /app/node_modules ./node_modules
COPY package*.json ./

# Copy backend source files
COPY src/ ./src/
COPY scripts/ ./scripts/
COPY app.js ./
COPY server.js ./

# Use unprivileged 'node' user for security
USER node

# Expose backend API port
EXPOSE 5000

# Start server
CMD ["node", "src/server.js"]
