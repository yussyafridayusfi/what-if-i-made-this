import { makeListTodos } from "./list-todo";
import { makeCreateTodo } from './create-todo.js';
import { makeUpdateTodo } from "./update-todo";
import { makeDeleteTodo } from "./delete-todo.js";
import { makeClearCompleted } from './clear-completed.js';

export function makeTodoUseCases(deps) {
    
    return {
        listTodos: makeListTodos(deps),
        createTodos: makeCreateTodos(deps),
        updateTodos: makeUpdateTodos(deps),
        deleteTodos: makeDeleteTodos(deps),
        clearCompleted: makeClearCompleted(deps),
    };

}