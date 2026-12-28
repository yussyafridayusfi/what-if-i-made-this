export const makeClearCompleted = ({ todoRepository }) => async () => {
    const deletedCount = await todoRepository.deletedCompleted();
    return { deletedCount };
};