// Deterministic test-only environment defaults so Jest runs cleanly without a local .env file
process.env.NODE_ENV = process.env.NODE_ENV || 'test';
process.env.JWT_ACCESS_SECRET = process.env.JWT_ACCESS_SECRET || 'test-only-access-secret-not-for-production';
process.env.JWT_REFRESH_SECRET = process.env.JWT_REFRESH_SECRET || 'test-only-refresh-secret-not-for-production';
process.env.FRONTEND_URL = process.env.FRONTEND_URL || 'http://localhost:3000';
