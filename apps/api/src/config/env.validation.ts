import { plainToInstance, Transform, Type } from 'class-transformer';
import {
  IsBoolean,
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  IsUrl,
  Matches,
  Max,
  Min,
  MinLength,
  validateSync,
} from 'class-validator';
import { PAYMENT_PROVIDER_NAMES } from '../modules/payments/payment-provider';

/** Strict boolean parsing: the string "false" must never become true. */
function parseBoolean(value: unknown): unknown {
  if (typeof value === 'boolean') {
    return value;
  }
  if (typeof value === 'string') {
    const normalized = value.trim().toLowerCase();
    if (normalized === 'true' || normalized === '1') {
      return true;
    }
    if (normalized === 'false' || normalized === '0') {
      return false;
    }
  }
  return value;
}

class EnvironmentVariables {
  @IsOptional()
  @IsIn(['development', 'test', 'production'])
  NODE_ENV?: string;

  @IsOptional()
  @IsIn(['local', 'staging', 'production'])
  APP_ENV?: string;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(65535)
  PORT?: number;

  @IsOptional()
  @IsUrl({ require_tld: false, require_protocol: true, protocols: ['http', 'https'] })
  WEB_ORIGIN?: string;

  @IsOptional()
  @IsString()
  CORS_ORIGINS?: string;

  @IsString()
  @MinLength(1)
  @Matches(/^postgres(ql)?:\/\//, {
    message: 'DATABASE_URL must be a PostgreSQL connection string',
  })
  DATABASE_URL!: string;

  @IsOptional()
  @IsString()
  TEST_DATABASE_URL?: string;

  @IsOptional()
  @Transform(({ value }) => parseBoolean(value))
  @IsBoolean()
  DEMO_AUTH_ENABLED?: boolean;

  /**
   * Testing aid: skips the sunbed booked-hours and kitchen-hours checks when
   * ordering food to a sunbed. Refused in production.
   */
  @IsOptional()
  @Transform(({ value }) => parseBoolean(value))
  @IsBoolean()
  DINING_IGNORE_TIME_RULES?: boolean;

  /** Payment adapter. Only `sandbox` exists; any other value fails start-up. */
  @IsOptional()
  @Transform(({ value }) => (typeof value === 'string' ? value.trim().toLowerCase() : value))
  @IsIn([...PAYMENT_PROVIDER_NAMES])
  PAYMENT_PROVIDER?: string;

  /**
   * Deliberate opt-in to run the sandbox adapter in production. Without it,
   * production start-up with PAYMENT_PROVIDER=sandbox fails.
   */
  @IsOptional()
  @Transform(({ value }) => parseBoolean(value))
  @IsBoolean()
  ALLOW_SANDBOX_PAYMENTS?: boolean;

  @IsOptional()
  @IsString()
  TICKET_SECRET?: string;

  /** HMAC key for lost-and-found verification answers. Required in production. */
  @IsOptional()
  @IsString()
  @MinLength(16)
  LOST_FOUND_ANSWER_SECRET?: string;

  /** Days a found item is held (and a lost report stays open) before expiry. */
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(365)
  LOST_FOUND_HOLDING_DAYS?: number;

  @IsOptional()
  @IsString()
  LOG_LEVEL?: string;

  @IsOptional()
  @IsIn(['hybrid', 'fixture'])
  TOUR_PLANNER_PROVIDER_MODE?: 'hybrid' | 'fixture';

  @IsOptional()
  @IsUrl({ require_tld: false, require_protocol: true, protocols: ['http', 'https'] })
  TOUR_PLANNER_OSRM_URL?: string;

  @IsOptional()
  @IsUrl({ require_tld: false, require_protocol: true, protocols: ['http', 'https'] })
  TOUR_PLANNER_OVERPASS_URL?: string;

  @IsOptional()
  @IsUrl({ require_tld: false, require_protocol: true, protocols: ['http', 'https'] })
  TOUR_PLANNER_NOMINATIM_URL?: string;

  /** Server-only Google AI Studio (Gemini Developer API) key for /guide virtual guide. */
  @IsOptional()
  @IsString()
  GEMINI_API_KEY?: string;

  @IsOptional()
  @IsString()
  @MinLength(1)
  VIRTUAL_GUIDE_MODEL?: string;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(2000)
  @Max(30000)
  VIRTUAL_GUIDE_TIMEOUT_MS?: number;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(128)
  @Max(1024)
  VIRTUAL_GUIDE_MAX_OUTPUT_TOKENS?: number;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(120)
  VIRTUAL_GUIDE_RATE_LIMIT_PER_MIN?: number;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(10000)
  VIRTUAL_GUIDE_DAILY_AI_BUDGET?: number;
}

export function validateEnvironment(config: Record<string, unknown>): Record<string, unknown> {
  const normalizedConfig: Record<string, unknown> = { ...config };
  for (const key of [
    'TOUR_PLANNER_OSRM_URL',
    'TOUR_PLANNER_OVERPASS_URL',
    'TOUR_PLANNER_NOMINATIM_URL',
  ]) {
    if (typeof normalizedConfig[key] === 'string' && normalizedConfig[key].trim() === '') {
      delete normalizedConfig[key];
    }
  }

  const validated = plainToInstance(EnvironmentVariables, normalizedConfig, {
    enableImplicitConversion: false,
  });

  const errors = validateSync(validated, {
    skipMissingProperties: false,
    forbidUnknownValues: false,
  });

  if (errors.length > 0) {
    const properties = [...new Set(errors.map((error) => error.property))].join(', ');
    throw new Error(`Invalid environment configuration: ${properties}`);
  }

  const isProduction = validated.NODE_ENV === 'production' || validated.APP_ENV === 'production';

  const demoEnabled = validated.DEMO_AUTH_ENABLED ?? true;
  if (demoEnabled && isProduction) {
    throw new Error('DEMO_AUTH_ENABLED must not be enabled in production');
  }

  if (validated.DINING_IGNORE_TIME_RULES && isProduction) {
    throw new Error('DINING_IGNORE_TIME_RULES must not be enabled in production');
  }

  const paymentProvider = validated.PAYMENT_PROVIDER ?? 'sandbox';
  if (paymentProvider === 'sandbox' && isProduction && validated.ALLOW_SANDBOX_PAYMENTS !== true) {
    throw new Error(
      'PAYMENT_PROVIDER=sandbox confirms bookings without collecting money; set ALLOW_SANDBOX_PAYMENTS=true to allow it in production',
    );
  }

  const tourPlannerMode =
    validated.TOUR_PLANNER_PROVIDER_MODE ?? (validated.NODE_ENV === 'test' ? 'fixture' : 'hybrid');
  if (isProduction && !validated.LOST_FOUND_ANSWER_SECRET) {
    throw new Error('LOST_FOUND_ANSWER_SECRET must be set in production');
  }

  return {
    ...config,
    ...validated,
    DEMO_AUTH_ENABLED: demoEnabled,
    PAYMENT_PROVIDER: paymentProvider,
    ALLOW_SANDBOX_PAYMENTS: validated.ALLOW_SANDBOX_PAYMENTS ?? false,
    TOUR_PLANNER_PROVIDER_MODE: tourPlannerMode,
    TOUR_PLANNER_OSRM_URL: validated.TOUR_PLANNER_OSRM_URL ?? 'https://router.project-osrm.org',
    TOUR_PLANNER_OVERPASS_URL:
      validated.TOUR_PLANNER_OVERPASS_URL ?? 'https://overpass-api.de/api/interpreter',
    TOUR_PLANNER_NOMINATIM_URL:
      validated.TOUR_PLANNER_NOMINATIM_URL ?? 'https://nominatim.openstreetmap.org',
    VIRTUAL_GUIDE_MODEL: validated.VIRTUAL_GUIDE_MODEL ?? 'gemini-flash-lite-latest',
    VIRTUAL_GUIDE_TIMEOUT_MS: validated.VIRTUAL_GUIDE_TIMEOUT_MS ?? 12000,
    VIRTUAL_GUIDE_MAX_OUTPUT_TOKENS: validated.VIRTUAL_GUIDE_MAX_OUTPUT_TOKENS ?? 600,
    VIRTUAL_GUIDE_RATE_LIMIT_PER_MIN: validated.VIRTUAL_GUIDE_RATE_LIMIT_PER_MIN ?? 12,
    VIRTUAL_GUIDE_DAILY_AI_BUDGET: validated.VIRTUAL_GUIDE_DAILY_AI_BUDGET ?? 250,
  };
}
