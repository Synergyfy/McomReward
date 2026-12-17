import { Type } from "class-transformer";
import {
  ArrayMaxSize,
  ArrayMinSize,
  IsArray,
  IsBoolean,
  IsIn,
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsString,
  Max,
  MaxLength,
  Min,
  ValidateNested,
} from "class-validator";

export class DashboardAccessChangeDto {
  @IsIn(["business", "customer"])
  surface: "business" | "customer";

  @IsIn(["section", "page"])
  entityType: "section" | "page";

  @IsString()
  @IsNotEmpty()
  @MaxLength(160)
  entityKey: string;

  @IsBoolean()
  enabled: boolean;
}

export class PreviewDashboardAccessDto {
  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(500)
  @ValidateNested({ each: true })
  @Type(() => DashboardAccessChangeDto)
  changes: DashboardAccessChangeDto[];
}

export class SaveDashboardAccessDto extends PreviewDashboardAccessDto {
  @IsInt()
  @Min(0)
  @Max(2147483647)
  expectedVersion: number;

  @IsString()
  @IsNotEmpty()
  @MaxLength(128)
  catalogVersion: string;
}

export class VerifyPreviewTokenDto {
  @IsString()
  @IsNotEmpty()
  @MaxLength(4096)
  token: string;
}

export class AuditQueryDto {
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  page?: number;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  limit?: number;
}
