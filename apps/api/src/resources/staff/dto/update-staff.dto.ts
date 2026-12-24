import {
  IsEmail,
  IsString,
  IsOptional,
  IsUrl,
  IsBoolean,
} from "class-validator";
import { ApiProperty } from "@nestjs/swagger";

export class UpdateStaffDto {
  @ApiProperty({
    description:
      "The full name of the staff member. Staff are local to the business and are not MCOM Central users.",
    required: false,
    example: "John Doe",
  })
  @IsString()
  @IsOptional()
  name?: string;

  @ApiProperty({
    description:
      "The first name of the staff member. Optional legacy field; prefer name.",
    required: false,
    example: "John",
  })
  @IsString()
  @IsOptional()
  firstName?: string;

  @ApiProperty({
    description: "The last name of the staff member.",
    required: false,
    example: "Doe",
  })
  @IsString()
  @IsOptional()
  lastName?: string;

  @ApiProperty({
    description: "The email address of the staff member.",
    required: false,
    example: "john.doe@new-email.com",
  })
  @IsEmail()
  @IsOptional()
  email?: string;

  @ApiProperty({
    description: "The new password for the staff member account.",
    required: false,
    example: "newStrongPassword456",
  })
  @IsString()
  @IsOptional()
  password?: string;

  @ApiProperty({
    description: "The URL of the avatar for the staff member.",
    required: false,
    example: "https://example.com/new-avatar.png",
  })
  @IsUrl()
  @IsOptional()
  avatar?: string;

  @ApiProperty({
    description: "Whether the staff member account is disabled.",
    required: false,
    example: true,
  })
  @IsBoolean()
  @IsOptional()
  isDisabled?: boolean;
}
