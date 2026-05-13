-- MySQL init script for АгроФорма dev environment
-- This runs automatically on first container start

CREATE DATABASE IF NOT EXISTS agroforma_dev
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_unicode_ci;

CREATE DATABASE IF NOT EXISTS agroforma_test
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_unicode_ci;

-- User is already created via MYSQL_USER/MYSQL_PASSWORD env vars
-- Grant additional permissions for test database
GRANT ALL PRIVILEGES ON agroforma_dev.* TO 'agroforma'@'%';
GRANT ALL PRIVILEGES ON agroforma_test.* TO 'agroforma'@'%';
FLUSH PRIVILEGES;
