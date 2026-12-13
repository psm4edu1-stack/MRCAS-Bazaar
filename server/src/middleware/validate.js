/**
 * Validates req.body, req.query, or req.params against a Zod schema.
 */
export function validate(schema, source = 'body') {
  return (req, res, next) => {
    const result = schema.safeParse(req[source]);
    if (!result.success) {
      return res.status(400).json({
        success: false,
        message: 'Validation failed.',
        details: result.error.flatten().fieldErrors,
      });
    }
    req[source] = result.data;
    return next();
  };
}
