import { ApiProperty } from "@nestjs/swagger";
import { IsArray, IsOptional, IsUUID } from "class-validator";
import { BaseCampaignDto } from "./base-campaign.dto";

export class CreateCampaignAdminDto extends BaseCampaignDto {
  @ApiProperty({
    description: "The ID of the business this campaign belongs to.",
    required: false,
  })
  @IsOptional()
  @IsUUID()
  business_id?: string;

  @ApiProperty({
    description: "The IDs of the rewards attached to the campaign.",
    type: [String],
    required: false,
  })
  @IsOptional()
  @IsArray()
  @IsUUID("all", { each: true })
  reward_ids?: string[];

  @ApiProperty({
    description: "The IDs of the target plans for this campaign.",
    type: [String],
    required: false,
  })
  @IsOptional()
  @IsArray()
  @IsUUID("all", { each: true })
  target_plan_ids?: string[];

  @ApiProperty({
    description:
      "The IDs of the target plan variants for this campaign (preferred).",
    type: [String],
    required: false,
  })
  @IsOptional()
  @IsArray()
  @IsUUID("all", { each: true })
  target_plan_variant_ids?: string[];

  @ApiProperty({
    description: "The IDs of the target access passes for this campaign.",
    type: [String],
    required: false,
  })
  @IsOptional()
  @IsArray()
  @IsUUID("all", { each: true })
  target_access_pass_ids?: string[];
}
