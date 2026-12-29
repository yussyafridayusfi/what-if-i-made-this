import { Router } from 'express';

const wrap = (fn) => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);

export function makeTodoRoutes({ todoController }) {
    
    const router = Router();

    router.get('/', wrap(controller.list));
    router.post('/', wrap(controller.create));
    router.delete('/completed', wrap(controller.clearCompleted));
    router.patch('/:id', wrap(controller.update));
    router.delete('/:id', wrap(controller.remove));

    return router;

}