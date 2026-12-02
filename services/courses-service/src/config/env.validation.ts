import Joi = require('joi');

export const envValidationSchema = Joi.object({
  NODE_ENV: Joi.string()
    .valid('development', 'production', 'test')
    .default('development'),
  PORT: Joi.number().default(3002),

  DB_HOST: Joi.string().default('localhost'),
  DB_PORT: Joi.number().default(5433),
  DB_USER: Joi.string().required(),
  DB_PASSWORD: Joi.string().required(),
  DB_NAME: Joi.string().default('courses_db'),
  JWT_ACCESS_SECRET: Joi.string().min(16).required(),
  S3_ENDPOINT: Joi.string().uri().default('http://localhost:4566'),
  S3_REGION: Joi.string().default('us-east-1'),
  S3_ACCESS_KEY_ID: Joi.string().default('test'),
  S3_SECRET_ACCESS_KEY: Joi.string().default('test'),
  S3_BUCKET: Joi.string().default('cursos-media'),
});