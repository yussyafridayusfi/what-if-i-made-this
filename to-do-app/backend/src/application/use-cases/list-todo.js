import { ValidationError } from '../../domain/errors.js';

const STATUSES = ['all', 'active', 'completed'];

export const makeListTodos = ({ todoRepository }) => async ({ status = 'all'} = {}) => {

    if (!STATUSES.includes(status)) {
        throw new ValidationError('Invalid status filter', [
            { field: 'status', message: `Status must be one of: ${STATUSES.join(', ')} `},
        ]);
    }
    return todoRepository.findAll({ status });
}
