import { Request, Response, NextFunction } from 'express';
import { z, ZodSchema } from 'zod';

// validation middleware
export const validationMiddleware = <T>(
  schema: ZodSchema<T>,
  source: 'body' | 'query' = 'body'
) => {
  return (req: Request, res: Response, next: NextFunction) => {
    try {
      const dataToValidate = source === 'query' ? req.query : req.body;
      schema.parse(dataToValidate);
      next();
    } catch (error) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({
          success: false,
          error: error.errors.map((e) => ({
            field: e.path.join('.'),
            message: e.message,
          })),
        });
      }
      return res.status(500).json({
        success: false,
        error: 'Internal server error during validation',
      });
    }
  };
};
