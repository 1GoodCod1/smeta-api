import { Type } from 'class-transformer';
import {
  IsIn,
  IsNumber,
  IsObject,
  IsOptional,
  IsString,
  Max,
  Min,
} from 'class-validator';
import { ESTIMATE_BLUEPRINT_CATEGORY_SLUGS } from '../common/constants/estimate-category-slugs.constants';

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
