import type { ErrorRequestHandler, RequestHandler } from 'express';
import { MulterError } from 'multer';
import { ZodError } from 'zod';

export class ApiError extends Error {
  constructor(
    public statusCode: number,
    message: string,
  ) {
    super(message);
  }
}
export const notFound: RequestHandler = (_req, _res, next) =>
  next(new ApiError(404, 'Route not found'));
export const errorHandler: ErrorRequestHandler = (err, _req, res, next) => {
  if (res.headersSent) return next(err);
  let error = new ApiError(500, 'Something went wrong. Try again later.');
  if (err instanceof ApiError) error = err;
  else if (err instanceof ZodError)
    error = new ApiError(400, err.issues[0]?.message || 'Check your input.');
  else if (err instanceof MulterError)
    error =
      err.code === 'LIMIT_FILE_SIZE'
        ? new ApiError(413, 'Files must be 10 MB or smaller.')
        : new ApiError(400, 'Check the file and upload fields.');
  else if (err.code === 11000 || err.name === 'VersionError')
    error = new ApiError(409, 'Record already exists or changed. Refresh and try again.');
  else if (err.name === 'CastError' || err.name === 'ValidationError' || err.status === 400)
    error = new ApiError(400, 'Invalid request or identifier.');
  else if (err.status === 413) error = new ApiError(413, 'Request too large.');
  else if (err.name?.startsWith('Mongo'))
    error = new ApiError(503, 'Database unavailable. Try again shortly.');
  if (error.statusCode >= 500 && !(err instanceof ApiError))
    console.error('Request failed', error.statusCode, err.name);
  res.status(error.statusCode).json({ success: false, error: error.message });
};
