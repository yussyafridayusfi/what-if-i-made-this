import express from 'express';
import cors from 'cors';
import { makeTodoController } from './todo-controller.js';
import { makeTodoRoutes } from './routes.js';
import { errorHandler, notFoundRoute } from './error-handler.js';

export function createApp({ useCases, corsOrigin, checkDatabase}) {

    const app = express();
    app.use(cors({ origin: corsOrigin }));
    app.use(express.json({ limit: '10kb' }));

    app.get('/health', async (_req, res) => {

        try {

            await checkDatabase();
            res.json({
                success: 'ok',
                database: 'up'
            })
        } catch (err) {
            res.status(503).json({
                status: 'error',
                database: 'down'
            });
        }

    });


    app.use('/api/v1/todos', makeTodoRoutes(makeTodoController(useCases)));

    app.use(notFoundRoute);
    app.use(errorHandler);

    return app;

}