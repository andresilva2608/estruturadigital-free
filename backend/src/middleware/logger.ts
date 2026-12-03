import { Request, Response, NextFunction } from 'express';
import { v4 as uuidv4 } from 'uuid';

declare global {
  namespace Express {
    interface Request {
      correlationId?: string;
      startTime?: number;
    }
  }
}

export function loggerMiddleware(req: Request, res: Response, next: NextFunction) {
  // Generate correlation ID
  req.correlationId = req.headers['x-correlation-id'] as string || uuidv4();
  req.startTime = Date.now();

  // Set correlation ID in response header
  res.setHeader('x-correlation-id', req.correlationId);

  // Log request
  const logData = {
    type: 'request',
    correlationId: req.correlationId,
    method: req.method,
    path: req.path,
    userId: req.user?.id,
    companyId: req.companyId,
    projectId: req.projectId,
    userAgent: req.headers['user-agent'],
    ip: req.ip,
    timestamp: new Date().toISOString(),
  };

  console.log(JSON.stringify(logData));

  // Log response on finish
  res.on('finish', () => {
    const duration = Date.now() - (req.startTime || Date.now());
    const responseLog = {
      type: 'response',
      correlationId: req.correlationId,
      method: req.method,
      path: req.path,
      statusCode: res.statusCode,
      duration,
      timestamp: new Date().toISOString(),
    };

    console.log(JSON.stringify(responseLog));
  });

  next();
}

export function logError(error: Error, context?: Record<string, unknown>) {
  const errorLog = {
    type: 'error',
    message: error.message,
    stack: error.stack,
    ...context,
    timestamp: new Date().toISOString(),
  };

  console.error(JSON.stringify(errorLog));
}
