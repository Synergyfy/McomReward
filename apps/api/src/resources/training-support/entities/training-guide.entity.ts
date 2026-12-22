import {
  Entity,
  Column,
  ManyToMany,
  JoinTable,
  ManyToOne,
  JoinColumn,
} from "typeorm";
import { AbstractBaseEntity } from "../../../database/entities/base.entity";
import { Plan } from "../../plans/entities/plan.entity";
import { PlanVariant } from "../../plans/entities/plan-variant.entity";
import { AccessPassPlan } from "../../access-passes/entities/access-pass-plan.entity";
import { TrainingVideo } from "./training-video.entity";
import { HelpCenterArticle } from "./help-center-article.entity";
import { ApiProperty } from "@nestjs/swagger";

@Entity("training_guides")
export class TrainingGuide extends AbstractBaseEntity {
  @ApiProperty()
  @Column()
  title: string;

  @ApiProperty()
  @Column("text")
  description: string;

  @ApiProperty({ type: () => Plan })
  @ManyToOne(() => Plan)
  @JoinColumn({ name: "target_plan_id" })
  targetPlan: Plan;

  @Column({ name: "target_plan_id", nullable: true })
  target_plan_id: string;

  @ApiProperty({ type: () => PlanVariant, isArray: true })
  @ManyToMany(() => PlanVariant)
  @JoinTable({
    name: "training_guide_plan_variants",
    joinColumn: { name: "trainingGuidesId", referencedColumnName: "id" },
    inverseJoinColumn: { name: "planVariantId", referencedColumnName: "id" },
  })
  targetPlanVariants: PlanVariant[];

  @ManyToMany(() => AccessPassPlan)
  @JoinTable({
    name: "training_guide_access_passes",
    joinColumn: { name: "trainingGuidesId", referencedColumnName: "id" },
    inverseJoinColumn: {
      name: "accessPassPlanId",
      referencedColumnName: "id",
    },
  })
  targetAccessPasses: AccessPassPlan[];

  @ApiProperty({ type: () => TrainingVideo, isArray: true })
  @ManyToMany(() => TrainingVideo)
  @JoinTable({ name: "training_guide_videos" })
  videos: TrainingVideo[];

  @ApiProperty({ type: () => HelpCenterArticle, isArray: true })
  @ManyToMany(() => HelpCenterArticle)
  @JoinTable({ name: "training_guide_articles" })
  articles: HelpCenterArticle[];
}
