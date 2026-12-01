import 'dotenv/config';
import cors from 'cors';
import express, { type ErrorRequestHandler, type RequestHandler } from 'express';
import { handler } from './index';

const app = express();
const configuredOrigins = (process.env.CORS_ORIGINS || '')
  .split(',')
  .map(origin => origin.trim())
  .filter(Boolean);

if (process.env.NODE_ENV !== 'production') {
  configuredOrigins.push('http://localhost:5173', 'http://127.0.0.1:5173');
}
const allowedOrigins = new Set(configuredOrigins);

app.use(cors({
  origin(origin, callback) {
    callback(null, !origin || allowedOrigins.has(origin));
  },
}));
app.use(express.json({ limit: '1mb' }));

for (const [route, routeHandlers] of Object.entries(handler)) {
  const [method, path] = route.split(' ', 2);
  const routeHandler = routeHandlers[0];
  if (!method || !path || !routeHandler) {
    throw new Error(`Invalid API route definition: ${route}`);
  }

  const endpoint: RequestHandler = async (request, response, next) => {
    try {
      const result = await routeHandler({ body: request.body });
      response.status(result.statusCode).json(result.body);
    } catch (cause) {
      next(cause);
    }
  };

  if (method === 'GET') app.get(path, endpoint);
  else if (method === 'POST') app.post(path, endpoint);
  else throw new Error(`Unsupported API method: ${method}`);
}

const errorHandler: ErrorRequestHandler = (cause, _request, response, _next) => {
  console.error('Unhandled API error:', cause);
  response.status(500).json({ error: 'An unexpected backend error occurred.' });
};
app.use(errorHandler);

const port = Number(process.env.PORT || 3001);
if (!Number.isInteger(port) || port < 1 || port > 65535) {
  throw new Error('PORT must be a valid TCP port number.');
}

app.listen(port, '0.0.0.0', () => {
  console.log(`SmartRoute API listening on port ${port}`);
});
