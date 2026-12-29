import { ValidationError } from '../../domain/errors.js';

function parseId(raw) {

    const id = Number(raw);
    
    if (!Number.isInteger(id) || id <=0) {

        throw new ValidationError('Invalid id', [
            { field: 'id', message: 'Id must be a positive integer' }
        ]);
    }

    return id;

}

export function makeTodoController(useCases) {

    return {

        list: async (req, res) => {
            const todos = await useCases.listTodos({ status: req.query.status});
            
            res.json({ 
                success: true, 
                data: todos, 
                meta: { total: todos.length } 
            });
        },

        create: async (req,res) => {
            const todo = await useCases.createTodo({ title: req.body?.title });
            
            res.status(201).json({
                success: true,
                data: todo 
            });
        },

        update: async (req, res) => {
            const { title, completed } = req.body ?? {};
            const todo = await useCases.updateTodo(parseId(req.params.id), {title, completed });

            res.json({ 
                success: true, 
                data: todo 
            });
        },

        remove: async (req, res) => {
            await useCases.deleteTodo(parseId(req.params.id));

            res.status(204).end();
        },

        clearCompleted: async (_req, res) => {
            const result = await useCases.clearCompleted();

            res.json({
                success: true,
                data: result
            })
        },

    };

}