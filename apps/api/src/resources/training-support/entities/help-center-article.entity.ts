import { Entity, Column, ManyToMany, JoinTable } from "typeorm";
import { AbstractBaseEntity } from "../../../database/entities/base.entity";
import { TargetAudience } from "../enums/target-audience.enum";
import { Plan } from "../../plans/entities/plan.entity";
import { PlanVariant } from "../../plans/entities/plan-variant.entity";
import { AccessPassPlan } from "../../access-passes/entities/access-pass-plan.entity";
import { ApiProperty } from "@nestjs/swagger";

@Entity("help_center_articles")
export class HelpCenterArticle extends AbstractBaseEntity {
  @ApiProperty()
  @Column()
  title: string;

  @ApiProperty()
  @Column()
  category: string;

  @ApiProperty()
  @Column("text")
  content: string;

  @ApiProperty()
  @Column("text")
  short_description: string;

  @ApiProperty({ enum: TargetAudience })
  @Column({ type: "enum", enum: TargetAudience })
  target_audience: TargetAudience;

  @ApiProperty({ type: () => Plan, isArray: true })
  @ManyToMany(() => Plan)
  @JoinTable({
    name: "help_center_article_plans",
    joinColumn: { name: "helpCenterArticlesId", referencedColumnName: "id" },
    inverseJoinColumn: { name: "planId", referencedColumnName: "id" },
  })
  targetPlans: Plan[];

  @ManyToMany(() => PlanVariant)
  @JoinTable({
    name: "help_center_article_plan_variants",
    joinColumn: { name: "helpCenterArticlesId", referencedColumnName: "id" },
    inverseJoinColumn: { name: "planVariantId", referencedColumnName: "id" },
  })
  targetPlanVariants: PlanVariant[];

  @ManyToMany(() => AccessPassPlan)
  @JoinTable({
    name: "help_center_article_access_passes",
    joinColumn: { name: "helpCenterArticlesId", referencedColumnName: "id" },
    inverseJoinColumn: {
      name: "accessPassPlanId",
      referencedColumnName: "id",
    },
  })
  targetAccessPasses: AccessPassPlan[];
}
