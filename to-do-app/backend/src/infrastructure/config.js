import 'dotenv/config';

function required(name) {
    const value = process.env[name];

    if (!value) {
        throw new Error(`Missing environtment variable ${name}. Copy .env.example to .env and fill it in.`);
    }
    return value;
}

export const config = {
    port: Number(process.env.PORT || 3000),
    databaseUrl: required('DATABASE_URL'),
    consrOrigin: process.env.CORS_ORIGIN || 'http://localhost:5173',
};