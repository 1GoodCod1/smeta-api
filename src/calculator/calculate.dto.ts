import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  IsArray,
  IsIn,
  IsInt,
  IsNotEmpty,
  IsNumber,
  IsObject,
  IsOptional,
  IsString,
  Matches,
  Max,
  MaxLength,
  Min,
  ValidateNested,
} from 'class-validator';
import { ESTIMATE_BLUEPRINT_CATEGORY_SLUGS } from '../common/constants/estimate-category-slugs.constants';

const CUSTOM_ITEM_UNITS = [
  'buc', 'm', 'm2', 'm3', 'kg', 't', 'l', 'ore', 'zi', 'set', 'lot', 'punct', 'kW', 'kWp',
] as const;

export class CustomEstimateItemDto {
  @IsString()
  @Matches(/^[A-Za-z0-9_-]{1,64}$/)
  id!: string;

  @IsString()
  @IsNotEmpty()
  @MaxLength(120)
  @Matches(/^[^\u0000-\u001F\u007F<>]+$/u)
  title!: string;

  @IsIn(['labor', 'material', 'service'])
  kind!: 'labor' | 'material' | 'service';

  @IsString()
  @IsNotEmpty()
  @MaxLength(80)
  @Matches(/^[^\u0000-\u001F\u007F<>]+$/u)
  section!: string;

  @Type(() => Number)
  @IsNumber({ maxDecimalPlaces: 3 })
  @Min(0.001)
  @Max(1_000_000)
  quantity!: number;

  @IsIn(CUSTOM_ITEM_UNITS)
  unit!: (typeof CUSTOM_ITEM_UNITS)[number];

  // Money always crosses the API in bani, never as a floating-point MDL value.
  @Type(() => Number)
  @IsInt()
  @Min(0)
  @Max(1_000_000_000)
  unitPriceMinor!: number;

  @IsOptional()
  @IsString()
  @MaxLength(240)
  @Matches(/^[^\u0000-\u001F\u007F<>]*$/u)
  note?: string;
}

export class CalculateDto {
  @IsString()
  @IsIn(ESTIMATE_BLUEPRINT_CATEGORY_SLUGS)
  categorySlug!: string;

  @IsOptional()
  @IsIn(['ro', 'ru'])
  locale?: 'ro' | 'ru';

  @IsObject()
  diagnostic!: Record<string, unknown>;

  @IsOptional()
  @IsObject()
  unitPrices?: Record<string, unknown>;

  @IsOptional()
  @IsArray()
  @ArrayMaxSize(100)
  @ValidateNested({ each: true })
  @Type(() => CustomEstimateItemDto)
  customItems?: CustomEstimateItemDto[];

  @IsOptional()
  @IsObject()
  plan2d?: Record<string, unknown>;

  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(0)
  @Max(50)
  marginPct?: number;

  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(0)
  @Max(30)
  riskReservePct?: number;

  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(0)
  @Max(30)
  vatRate?: number;

  @IsOptional()
  @IsIn(['easy', 'medium', 'difficult'])
  accessDifficulty?: 'easy' | 'medium' | 'difficult';

  @IsOptional()
  @IsIn(['normal', 'urgent', 'emergency'])
  urgency?: 'normal' | 'urgent' | 'emergency';

  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(0)
  @Max(200)
  siteFloor?: number;
}
