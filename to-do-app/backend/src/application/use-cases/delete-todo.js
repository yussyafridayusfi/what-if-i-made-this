import { NotFoundError } from '../../domain/errors.js';

export const makeDeleteTodo = ({ todoRepository }) => async (id) => {
    const deleted = await todoRepository.delete(id);

    if (!deleted) throw new NotFoundError(`Todo ${id} not found`);
}