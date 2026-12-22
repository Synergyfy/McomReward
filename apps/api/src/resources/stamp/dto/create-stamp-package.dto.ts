import { ApiProperty } from "@nestjs/swagger";
import {
  IsString,
  IsNotEmpty,
  IsInt,
  IsNumber,
  IsBoolean,
  IsArray,
  IsUUID,
  IsOptional,
} from "class-validator";

export class CreateStampPackageDto {
  @ApiProperty({ description: "The name of the stamp package" })
  @IsString()
  @IsNotEmpty()
  name: string;

  @ApiProperty({ description: "The number of stamps in the package" })
  @IsInt()
  stamps: number;

  @ApiProperty({ description: "The price of the stamp package" })
  @IsNumber()
  price: number;

  @ApiProperty({ description: "Whether the package is active", default: true })
  @IsBoolean()
  is_active: boolean;

  @ApiProperty({
    description: "Plans that can purchase this package",
    type: [String],
    required: false,
  })
  @IsArray()
  @IsUUID("all", { each: true })
  @IsOptional()
  plan_ids?: string[];

  @ApiProperty({
    description:
      "Plan variants that can purchase this package (preferred)",
    type: [String],
    required: false,
  })
  @IsArray()
  @IsUUID("all", { each: true })
  @IsOptional()
  plan_variant_ids?: string[];

  @ApiProperty({
    description: "Access passes that can purchase this package",
    type: [String],
    required: false,
  })
  @IsArray()
  @IsUUID("all", { each: true })
  @IsOptional()
  access_pass_ids?: string[];
}
