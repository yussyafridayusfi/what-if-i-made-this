export function responseHelpers(req, res, next) {
  res.ok = (data, statusCode = 200) => {
    res.status(statusCode).json({
      data,
      meta: { requestId: req.id || null },
    });
  };
  next();
}
