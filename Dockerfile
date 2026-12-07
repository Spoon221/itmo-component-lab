FROM node:22-alpine

LABEL org.opencontainers.image.source="https://github.com/Spoon221/itmo-component-lab"
LABEL org.opencontainers.image.title="ITMO Filesystem Component (506807)"
LABEL org.opencontainers.image.description="Read-only recursive /data analyzer for ITMO component lab, ISU 506807"

WORKDIR /app
COPY package.json ./
COPY src ./src

CMD ["node", "src/cli.mjs"]
