import { Type } from 'class-transformer';
import {
  IsBoolean,
  IsOptional,
  IsString,
  Matches,
  MaxLength,
  ValidateNested,
} from 'class-validator';
import { CalculateDto } from '../calculator/calculate.dto';

export class PdfBrandingDto {
  @IsOptional()
  @IsString()
  @MaxLength(80)
  @Matches(/^[^\u0000-\u001F\u007F<>]{1,80}$/u)
  companyName?: string;

  @IsOptional()
  @IsString()
  @MaxLength(360_000)
  @Matches(/^data:image\/(?:png|jpeg);base64,[A-Za-z0-9+/]+={0,2}$/)
  logoDataUrl?: string;
}

export class ExportEstimatePdfDto extends CalculateDto {
  @IsOptional()
  @IsString()
  @MaxLength(120)
  @Matches(/^[^\u0000-\u001F\u007F<>]{1,120}$/u)
  projectTitle?: string;

  @IsOptional()
  @ValidateNested()
  @Type(() => PdfBrandingDto)
  branding?: PdfBrandingDto;

  @IsOptional()
  @IsString()
  @MaxLength(2048)
  paymentToken?: string;
}

export class PdfCheckoutDto {
  @IsString()
  @MaxLength(80)
  categorySlug!: string;

  @IsBoolean()
  branded!: boolean;

  @IsOptional()
  @Matches(/^(?:ru|ro)$/)
  locale?: 'ru' | 'ro';

  @IsOptional()
  @IsString()
  @MaxLength(64)
  promoCode?: string;
}

export class ConfirmPdfCheckoutDto {
  @IsString()
  @MaxLength(4096)
  checkoutToken!: string;

  @IsOptional()
  @Matches(/^(?:ru|ro)$/)
  locale?: 'ru' | 'ro';
}
