import Joi = require('joi');

export const envValidationSchema = Joi.object({
  NODE_ENV: Joi.string()
    .valid('development', 'production', 'test')
    .default('development'),
  PORT: Joi.number().default(3003),

  DB_HOST: Joi.string().default('localhost'),
  DB_PORT: Joi.number().default(5434),
  DB_USER: Joi.string().required(),
  DB_PASSWORD: Joi.string().required(),
  DB_NAME: Joi.string().default('progress_db'),
  JWT_ACCESS_SECRET: Joi.string().min(16).required(),
  COURSES_SERVICE_URL: Joi.string().uri().default('http://localhost:3002'),
  RABBITMQ_URL: Joi.string().default('amqp://cursos_mq:cursos_mq_pass@localhost:5672'),
});
