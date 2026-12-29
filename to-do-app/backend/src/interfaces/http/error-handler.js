import { NotFoundError, ValidationError } from '../../domain/errors.js';

export function notFoundRoute(req, res) {

    res.status(404).json({
        success: false,
        error: { 
            code: 'ROUTE_NOT_FOUND',
            message: `Route ${req.method} ${req.originUrl} not found`
        },
    });

}

export function errorHandler(err, _req, res, _next) {

    if (err instanceof ValidationError) {

        return res.status(400).json({
            success: false,
            error: {
                code: 'VALIDATION_ERROR',
                message: err.message,
                details: err.details,
            },
        });
    }

    if (err instanceof NotFoundError) {

        return res.status(404).json({
            success: false,
            error: {
                code: 'NOT_FOUND',
                message: err.message,
            },
        });
    }

    if (err.type === 'entity.parse.failed') {

        return res.status(400).json({
            success: false,
            error: {
                code: 'INVALID_JSON',
                message: 'Request body is not valid JSON',
            },
        });
    }

    console.error(err);

    return res.status(500).json({
        success: false,
        error: {
            code: 'INTERNAL_SERVER_ERROR',
            message: 'An unexpected error occurred',
        },
    });

}