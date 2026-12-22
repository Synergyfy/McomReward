import { PartialType } from "@nestjs/swagger";
import { CreateCampaignDto } from "./create-campaign.dto";
import { CreateCampaignAdminDto } from "./create-campaign-admin.dto";
import { ApiProperty } from "@nestjs/swagger";
import { IsArray, IsOptional, IsUUID, IsInt } from "class-validator";

export class UpdateCampaignDto extends PartialType(CreateCampaignDto) {
  @ApiProperty({
    description: "The IDs of the business rewards attached to the campaign.",
    type: [String],
    required: false,
  })
  @IsOptional()
  @IsArray()
  @IsUUID("all", { each: true })
  business_reward_ids?: string[];

  @ApiProperty({
    description: "The remaining number of slots available for the campaign.",
    required: false,
  })
  @IsOptional()
  @IsInt()
  remaining_slots?: number;
}

export class UpdateCampaignAdminDto extends PartialType(
  CreateCampaignAdminDto,
) {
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
