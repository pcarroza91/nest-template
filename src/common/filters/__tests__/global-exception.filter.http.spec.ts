import {
  ArgumentsHost,
  BadRequestException,
  Logger,
  NotFoundException,
  ServiceUnavailableException,
} from '@nestjs/common';
import { ApiResponse } from '../../interfaces/api-response.interface';
import { GlobalExceptionFilter } from '../global-exception.filter';

function capture(exception: unknown): { status: number; body: ApiResponse<null> } {
  const res = { status: jest.fn().mockReturnThis(), json: jest.fn() };
  const host = {
    switchToHttp: () => ({
      getRequest: () => ({ method: 'GET', url: '/health', originalUrl: '/health' }),
      getResponse: () => res,
    }),
  } as unknown as ArgumentsHost;

  new GlobalExceptionFilter().catch(exception, host);

  const [[status]] = res.status.mock.calls as [[number]];
  const [[body]] = res.json.mock.calls as [[ApiResponse<null>]];
  return { status, body };
}

describe('GlobalExceptionFilter · HttpException · partición por forma del payload', () => {
  beforeAll(() => {
    jest.spyOn(Logger.prototype, 'error').mockImplementation(() => undefined);
  });

  it('503 de terminus: message de texto y un error por dependencia caída', () => {
    const { status, body } = capture(
      new ServiceUnavailableException({
        status: 'error',
        info: { memory_heap: { status: 'up' } },
        error: { database: { status: 'down', message: 'timeout' }, cache: { status: 'down' } },
        details: {},
      }),
    );

    expect(status).toBe(503);
    expect(typeof body.message).toBe('string');
    expect(body.errors).toEqual([
      { code: 'ServiceUnavailableException', field: 'database', message: 'timeout' },
      { code: 'ServiceUnavailableException', field: 'cache', message: 'down' },
    ]);
  });

  it('dependencia sin message ni status: mensaje genérico', () => {
    const { body } = capture(new ServiceUnavailableException({ error: { queue: 42 } }));

    expect(body.errors).toEqual([
      { code: 'ServiceUnavailableException', field: 'queue', message: 'no disponible' },
    ]);
  });

  it('ValidationPipe: un error por mensaje con el nombre HTTP como código', () => {
    const { status, body } = capture(new BadRequestException(['name too short', 'code invalid']));

    expect(status).toBe(400);
    expect(body.message).toBe('Bad Request');
    expect(body.errors).toEqual([
      { code: 'Bad Request', message: 'name too short' },
      { code: 'Bad Request', message: 'code invalid' },
    ]);
  });

  it('payload de texto: se usa tal cual', () => {
    const { status, body } = capture(new NotFoundException('Cannot GET /x'));

    expect(status).toBe(404);
    expect(body.errors).toEqual([{ code: 'Not Found', message: 'Cannot GET /x' }]);
  });
});
