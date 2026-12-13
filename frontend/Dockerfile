FROM node:22-alpine AS builder

WORKDIR /app

COPY package*.json ./

RUN npm ci

COPY . .

ARG VITE_API_BASE_URL
ARG VITE_FIREBASE_API_KEY
ARG VITE_FIREBASE_AUTH_DOMAIN
ARG VITE_FIREBASE_PROJECT_ID
ARG VITE_FIREBASE_STORAGE_BUCKET
ARG VITE_FIREBASE_MESSAGING_SENDER_ID
ARG VITE_FIREBASE_APP_ID
ARG VITE_FIREBASE_MEASUREMENT_ID
ARG VITE_FREE_TIER_RADIUS_METERS
ARG VITE_PRO_TIER_RADIUS_METERS
ARG VITE_FREE_TIER_MAX_ACTIVE_EVENTS
ARG VITE_PRO_ORIGINAL_PRICE_INR
ARG VITE_PRO_OFFER_PRICE_INR
ARG VITE_AREA_CLUSTER_DIAMETER_METERS
ARG VITE_MAX_EVENTS_IN_AREA_CLUSTER
ARG VITE_ENDED_EVENT_GRACE_HOURS
ARG VITE_STARTING_SOON_THRESHOLD_MINUTES
ARG VITE_HOST_DELETE_WINDOW_MINUTES
ARG VITE_MAX_BANNER_SIZE_MB

# For local docker compose builds, frontend/.env is copied into the builder stage
# and sourced automatically. For CI/CD builds, build-args supply the values.
RUN if [ -f .env ]; then \
      tr -d '\r' < .env > /tmp/frontend.env && \
      set -a && . /tmp/frontend.env && set +a; \
    fi && \
    npm run build


FROM nginx:alpine

COPY nginx.conf /etc/nginx/conf.d/default.conf

COPY --from=builder /app/dist /usr/share/nginx/html

EXPOSE 80

CMD ["nginx", "-g", "daemon off;"]
