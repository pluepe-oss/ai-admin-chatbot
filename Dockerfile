FROM node:20-alpine

WORKDIR /app

# 의존성 먼저 복사 (레이어 캐시 활용)
COPY package*.json ./
RUN npm ci --omit=dev

# 소스 복사
COPY . .

# data 디렉토리 보장 (로그 파일 저장 경로)
RUN mkdir -p data

EXPOSE 3000

CMD ["node", "server.js"]
