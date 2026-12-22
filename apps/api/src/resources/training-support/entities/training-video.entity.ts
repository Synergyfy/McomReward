import { Entity, Column, ManyToMany, JoinTable } from "typeorm";
import { AbstractBaseEntity } from "../../../database/entities/base.entity";
import { TargetAudience } from "../enums/target-audience.enum";
import { Plan } from "../../plans/entities/plan.entity";
import { PlanVariant } from "../../plans/entities/plan-variant.entity";
import { AccessPassPlan } from "../../access-passes/entities/access-pass-plan.entity";
import { ApiProperty } from "@nestjs/swagger";

@Entity("training_videos")
export class TrainingVideo extends AbstractBaseEntity {
  @ApiProperty()
  @Column()
  title: string;

  @ApiProperty({ enum: TargetAudience })
  @Column({ type: "enum", enum: TargetAudience })
  target_audience: TargetAudience;

  @ApiProperty()
  @Column("text")
  description: string;

  @ApiProperty()
  @Column()
  video_url: string;

  @ApiProperty({ required: false })
  @Column({ nullable: true })
  cover_image: string;

  @ApiProperty({ type: () => Plan, isArray: true })
  @ManyToMany(() => Plan)
  @JoinTable({
    name: "training_video_plans",
    joinColumn: { name: "trainingVideosId", referencedColumnName: "id" },
    inverseJoinColumn: { name: "planId", referencedColumnName: "id" },
  })
  targetPlans: Plan[];

  @ManyToMany(() => PlanVariant)
  @JoinTable({
    name: "training_video_plan_variants",
    joinColumn: { name: "trainingVideosId", referencedColumnName: "id" },
    inverseJoinColumn: { name: "planVariantId", referencedColumnName: "id" },
  })
  targetPlanVariants: PlanVariant[];

  @ManyToMany(() => AccessPassPlan)
  @JoinTable({
    name: "training_video_access_passes",
    joinColumn: { name: "trainingVideosId", referencedColumnName: "id" },
    inverseJoinColumn: {
      name: "accessPassPlanId",
      referencedColumnName: "id",
    },
  })
  targetAccessPasses: AccessPassPlan[];
}
