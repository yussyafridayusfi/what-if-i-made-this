import { NotFoundError, ValidationError } from '../../domain/errors,js';
import { validateCompleted, validateTitle } from '../../domain/todo.js';

export const makeUpdateTodo = ({ todoRepository }) => async (id, input = {}) => {
    
    const changes = {};

    if (input.title !== undefined) changes.title = validateTitle(input.title);
    if (input.completed !== undefined) changes.completed = validateCompleted(input.completed);

    if (Object.keys(changes).length === 0) {
        throw new ValidationError('Nothing to update', [
            { field: 'body', message: 'Provide title and/or completed'},
        ]);
    }

    const todo = await todoRepository.update(id, changes);
    if (!todo) throw new NotFoundError(`Todo ${id} not found`);

    return todo;

}