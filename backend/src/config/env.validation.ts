import 'reflect-metadata';
import { LogLevel } from '@nestjs/common';
import { plainToInstance, Transform } from 'class-transformer';
import {
  ArrayNotEmpty,
  IsEnum,
  IsIn,
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsString,
  Max,
  Min,
  validateSync,
} from 'class-validator';
import { ConfigKey } from './config-key.enum';
import { Environment } from './environment.enum';

const LOG_LEVELS: LogLevel[] = [
  'log',
  'warn',
  'error',
  'debug',
  'verbose',
  'fatal',
];

/** Every variable the app reads. Required unless marked optional. */
export class EnvironmentVariables {
  @IsEnum(Environment)
  [ConfigKey.NODE_ENV]: Environment;

  /** Network interface to bind: localhost in dev, 0.0.0.0 in prod. */
  @IsString()
  @IsNotEmpty()
  [ConfigKey.HOST]: string;

  @IsInt()
  @Min(1)
  @Max(65535)
  [ConfigKey.PORT]: number;

  /** Comma-separated in the env file, for example `log,warn,error`. */
  @Transform(({ value }) =>
    typeof value === 'string'
      ? value
          .split(',')
          .map((level) => level.trim())
          .filter(Boolean)
      : value,
  )
  @ArrayNotEmpty()
  @IsIn(LOG_LEVELS, { each: true })
  [ConfigKey.LOG_LEVELS]: LogLevel[];

  /** Allowed CORS origin. Empty or missing disables CORS. */
  @IsOptional()
  @IsString()
  [ConfigKey.CORS_ORIGIN]?: string;

  /** Simulated latency of the in-memory database, in milliseconds. */
  @IsInt()
  @Min(0)
  [ConfigKey.DB_LATENCY_MS]: number;

  /** Folder of the built client, served by the API. Empty or missing disables it. */
  @IsOptional()
  @IsString()
  [ConfigKey.CLIENT_DIST_PATH]?: string;
}

/** Variables that may be empty: an empty value turns the feature off. */
const OPTIONAL_KEYS: string[] = [
  ConfigKey.CORS_ORIGIN,
  ConfigKey.CLIENT_DIST_PATH,
];

/** An empty value is a missing value, except for the optional variables. */
function withoutEmptyValues(
  config: Record<string, unknown>,
): Record<string, unknown> {
  return Object.fromEntries(
    Object.entries(config).filter(
      ([key, value]) => value !== '' || OPTIONAL_KEYS.includes(key),
    ),
  );
}

export function validate(
  config: Record<string, unknown>,
): EnvironmentVariables {
  const validatedConfig = plainToInstance(
    EnvironmentVariables,
    withoutEmptyValues(config),
    {
      enableImplicitConversion: true,
    },
  );
  const errors = validateSync(validatedConfig, {
    skipMissingProperties: false,
  });

  if (errors.length > 0) {
    throw new Error(errors.toString());
  }
  return validatedConfig;
}
