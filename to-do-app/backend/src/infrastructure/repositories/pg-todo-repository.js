const COLUMNS = 'id, title, completed, created_at, updated_at';

function toTodo(row) {

    return {
        id: row.id,
        title: row.title,
        completed: row.completed,
        createdAt: row.created_at.toISOString(),
        updatedAt: row.updated_at.toISOString(),
    };

}

export function makePgTodoRepository(pool) {

    return {
        
        async findAll({ status = 'all' } = {}) {
            
            const where = 
                status === 'active' ? 'WHERE completed = FALSE':
                status === 'completed' ? 'WHERE completed = TRUE' : '';

            const { rows } = await pool.query(`SELECT ${COLUMNS} FROM todos ${where} ORDER BY created_at DESC, id DESC`);

            return rows.map(toTodo);

        },

        async findById(id) {
            
            const { rows } = await pool.query(`SELECT ${COLUMNS} FROM todos WHERE id = $1`, [id]);

            return rows[0] ? toTodo(rows[0]) : null;

        },

        async create({ title }) {

            const { rows } = await pool.query(
                `INSERT INTO todos (title) VALUES ($1) RETURNING ${COLUMNS} `, [title]
            );

            return toTodo(rows[0]);

        },

        async update(id, {title, completed}) {

            const { rows } = await pool.query(
                `UPDATE todos SET 
                    title = COALESCE($2, title), 
                    completed = COALESCE($3, completed), 
                    updated_at = NOW() 
                    WHERE id = $1 RETURNING ${COLUMNS}`,
                [id, title ?? null, completed ?? null]
            );

            return rows[0] ? toTodo(rows[0]) : null;

        },

        async delete(id) {

            const { rowCount } = await pool.query(`DELETE FROM todos WHERE id = $1`, [id]);

            return rowCount > 0;

        },

        async deleteCompleted() {

            const { rowCount } = await pool.query(`DELETE FROM todos WHERE completed = TRUE`);

            return rowCount;
        },

    };

}