# Use Node 20 LTS (Debian-based)
FROM node:20-bullseye

# Set working directory inside container
WORKDIR /app

# Copy package.json and package-lock.json
COPY package*.json ./

# Install dependencies
RUN npm install

# Copy all frontend code (relative to Dockerfile)
COPY . .

# Expose Vite port
EXPOSE 5173

# Run Vite via npx to use local node_modules binary
CMD ["npx", "vite", "--host", "0.0.0.0"]