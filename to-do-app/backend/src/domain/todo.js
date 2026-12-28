import { ValidationError } from './errors.js';

export const TITLE_MAX_LENGTH = 200;

export function validateTitle(title) {
    
    if (typeof title !== 'string' || title.trim() === '') {
        throw new ValidationError('Title is required', [{field: 'title', message: 'Title is required'}]);
    }
    
    const trimmed = title.trim();
    if (trimmed.length > TITLE_MAX_LENGTH) {
        throw new ValidationError('Title is too long', [{field: 'title', message: 'Title is too long'}]);
    }
    return trimmed;
}

export function validateCompleted(completed) {

    if (typeof completed !== 'boolean') {
        throw new ValidationError('Completed must be a boolean', [{field: 'completed', message: 'Completed must be a boolean'}]);
    }
    return completed;
}