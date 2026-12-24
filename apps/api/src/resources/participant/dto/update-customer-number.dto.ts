import { ApiProperty } from "@nestjs/swagger";
import { IsNotEmpty, IsString } from "class-validator";

export class UpdateCustomerNumberDto {
  @ApiProperty({
    description: "The participant's customer number (UK phone number).",
    example: "07700 900123",
  })
  @IsString()
  @IsNotEmpty()
  phoneNumber: string;
}
