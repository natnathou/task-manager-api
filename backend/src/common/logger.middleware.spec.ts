import { Logger } from '@nestjs/common';
import { EventEmitter } from 'node:events';
import { LoggerMiddleware } from './logger.middleware';

describe('LoggerMiddleware', () => {
  let middleware: LoggerMiddleware;
  let logSpy: jest.SpyInstance;

  beforeEach(() => {
    jest.useFakeTimers();
    logSpy = jest.spyOn(Logger.prototype, 'log').mockImplementation();
    middleware = new LoggerMiddleware();
  });

  afterEach(() => {
    jest.useRealTimers();
    logSpy.mockRestore();
  });

  const run = () => {
    const req = { method: 'POST', originalUrl: '/api/tasks' };
    const res = Object.assign(new EventEmitter(), { statusCode: 201 });
    const next = jest.fn();
    middleware.use(req as never, res as never, next);
    return { res, next };
  };

  it('calls next without waiting for the response', () => {
    const { next } = run();

    expect(next).toHaveBeenCalledTimes(1);
    expect(logSpy).not.toHaveBeenCalled();
  });

  it('logs method, url, status and duration once the response finishes', () => {
    const { res } = run();

    jest.advanceTimersByTime(25);
    res.emit('finish');

    expect(logSpy).toHaveBeenCalledWith('POST /api/tasks 201 25ms');
  });
});
