# Stage 1: Build
FROM node:22-alpine AS build

WORKDIR /app

RUN npm install -g pnpm@10.15.0

# Copy dependency definitions
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./

# Copy monorepo source
COPY . .

# Install dependencies
RUN pnpm install --frozen-lockfile

# Build NestJS application
RUN pnpm --filter warehouse-server build

# Deploy production dependencies
RUN pnpm --filter warehouse-server --prod deploy --config.inject-workspace-packages=true production
# ---

# Stage 2: Production Stage
# This stage creates a lean image with only the built app and production dependencies.
FROM node:24.7.0-alpine

# Set the working directory
WORKDIR /app

# Copy the built application from the 'build' stage
COPY --from=build /app/production/dist ./dist

# Copy production node_modules from the 'build' stage
COPY --from=build /app/production/node_modules ./node_modules

# Copy the specific package.json for the app
COPY --from=build /app/production/package.json ./package.json

# Expose the port the app will run on. App Engine automatically routes traffic to 8080.
EXPOSE 8080

# The command to start the application.
# It uses 'node' directly, which is more efficient than using pnpm in the final image.
CMD [ "node", "dist/main.js" ]