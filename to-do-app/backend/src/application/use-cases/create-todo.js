import { validateTitle } from '../../domain/todo.js';

export const makeCreateTodo = ({ todoRepository }) => async({ title }) => {
    return todoRepository.create({ title: validateTitle(title)});
};