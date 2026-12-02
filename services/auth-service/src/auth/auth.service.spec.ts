import { ConflictException, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { Repository } from 'typeorm';
import { RedisService } from '../redis/redis.service';
import { User, UserRole } from '../users/entities/user.entity';
import { AuthService } from './auth.service';

describe('AuthService', () => {
  let service: AuthService;
  let usersRepo: Record<string, jest.Mock>;
  let jwtService: Record<string, jest.Mock>;
  let configService: Record<string, jest.Mock>;
  let redisService: Record<string, jest.Mock>;

  beforeEach(() => {
    usersRepo = {
      findOne: jest.fn(),
      create: jest.fn((data) => ({ id: 'user-uuid-1', ...data })),
      save: jest.fn(async (user) => user),
      find: jest.fn(),
    };
    jwtService = {
      signAsync: jest
        .fn()
        .mockResolvedValueOnce('access-token-1')
        .mockResolvedValueOnce('refresh-token-1'),
      verifyAsync: jest.fn(),
    };
    configService = {
      get: jest.fn((key: string, defaultVal?: unknown) => {
        if (key === 'JWT_REFRESH_SECRET') return 'refresh_secret_123456';
        return defaultVal;
      }),
    };
    redisService = {
      set: jest.fn().mockResolvedValue(undefined),
      get: jest.fn(),
      del: jest.fn().mockResolvedValue(undefined),
    };

    service = new AuthService(
      usersRepo as unknown as Repository<User>,
      jwtService as unknown as JwtService,
      configService as unknown as ConfigService,
      redisService as unknown as RedisService,
    );
  });

  it('registers a new user, hashes password and stores refresh token in Redis', async () => {
    usersRepo.findOne.mockResolvedValue(null);

    const res = await service.register({
      email: 'Alumno@Test.com',
      password: 'Password123',
      fullName: 'Juan Pérez',
      role: UserRole.ALUMNO,
    });

    expect(res.accessToken).toBe('access-token-1');
    expect(res.refreshToken).toBe('refresh-token-1');
    expect(res.user.email).toBe('alumno@test.com');
    expect(redisService.set).toHaveBeenCalledWith(
      'refresh:user-uuid-1',
      'refresh-token-1',
      604800,
    );
  });

  it('rejects duplicate email registration with ConflictException', async () => {
    usersRepo.findOne.mockResolvedValue({ id: 'existing' });

    await expect(
      service.register({
        email: 'dup@test.com',
        password: 'Password123',
        fullName: 'Duplicado',
      }),
    ).rejects.toThrow(ConflictException);
  });

  it('revokes refresh token in Redis on logout', async () => {
    const res = await service.logout('user-uuid-1');

    expect(redisService.del).toHaveBeenCalledWith('refresh:user-uuid-1');
    expect(res).toEqual({ loggedOut: true });
  });

  it('rejects login when user does not exist', async () => {
    usersRepo.findOne.mockResolvedValue(null);

    await expect(
      service.login({ email: 'nope@test.com', password: 'Password123' }),
    ).rejects.toThrow(UnauthorizedException);
  });
});
