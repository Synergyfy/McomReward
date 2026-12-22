import { Injectable, NotFoundException } from "@nestjs/common";
import { InjectRepository } from "@nestjs/typeorm";
import { Repository } from "typeorm";
import { HelpCenterArticle } from "../entities/help-center-article.entity";
import {
  CreateHelpCenterArticleDto,
  UpdateHelpCenterArticleDto,
  FilterHelpCenterArticleDto,
} from "../dto/help-center-article.dto";
import { PaginationResult } from "../../../common/interfaces/pagination-result.interface";
import { Plan } from "../../plans/entities/plan.entity";
import { PlanVariant } from "../../plans/entities/plan-variant.entity";
import { resolvePlanTargets } from "../../plans/utils/plan-target.util";
import { AccessPassPlan } from "../../access-passes/entities/access-pass-plan.entity";
import { resolveAccessPassTargets } from "../../access-passes/utils/access-pass-target.util";

@Injectable()
export class HelpCenterArticleService {
  constructor(
    @InjectRepository(HelpCenterArticle)
    private readonly articleRepository: Repository<HelpCenterArticle>,
    @InjectRepository(Plan)
    private readonly planRepository: Repository<Plan>,
    @InjectRepository(PlanVariant)
    private readonly planVariantRepository: Repository<PlanVariant>,
    @InjectRepository(AccessPassPlan)
    private readonly accessPassPlanRepository: Repository<AccessPassPlan>,
  ) {}

  private readonly articleRelations = [
    "targetPlans",
    "targetPlanVariants",
    "targetPlanVariants.plan",
    "targetPlanVariants.tierLevel",
    "targetAccessPasses",
  ];

  async create(
    createDto: CreateHelpCenterArticleDto,
  ): Promise<HelpCenterArticle> {
    const {
      target_plan_ids,
      target_plan_variant_ids,
      target_access_pass_ids,
      ...rest
    } = createDto;
    const { plans, variants } = await resolvePlanTargets(
      this.planRepository,
      this.planVariantRepository,
      { planIds: target_plan_ids, variantIds: target_plan_variant_ids },
    );
    const accessPasses = await resolveAccessPassTargets(
      this.accessPassPlanRepository,
      target_access_pass_ids,
    );

    const article = this.articleRepository.create({
      ...rest,
      targetPlans: plans,
      targetPlanVariants: variants,
      targetAccessPasses: accessPasses,
    });
    return this.articleRepository.save(article);
  }

  async findAll(
    filterDto: FilterHelpCenterArticleDto,
  ): Promise<PaginationResult<HelpCenterArticle>> {
    const {
      page = 1,
      limit = 10,
      target_audience,
      title,
      category,
    } = filterDto;
    const queryBuilder = this.articleRepository
      .createQueryBuilder("article")
      .leftJoinAndSelect("article.targetPlans", "plans")
      .leftJoinAndSelect("article.targetPlanVariants", "variants")
      .leftJoinAndSelect("variants.plan", "variantPlan")
      .leftJoinAndSelect("variants.tierLevel", "variantTierLevel")
      .leftJoinAndSelect("article.targetAccessPasses", "accessPasses");

    if (target_audience) {
      queryBuilder.andWhere("article.target_audience = :target_audience", {
        target_audience,
      });
    }

    if (title) {
      queryBuilder.andWhere("article.title ILIKE :title", {
        title: `%${title}%`,
      });
    }

    if (category) {
      queryBuilder.andWhere("article.category = :category", { category });
    }

    queryBuilder.orderBy("article.created_at", "DESC");

    const [data, total] = await queryBuilder
      .skip((page - 1) * limit)
      .take(limit)
      .getManyAndCount();

    const totalPages = Math.ceil(total / limit);

    return {
      data,
      total,
      page: Number(page),
      limit: Number(limit),
      totalPages,
      next: page < totalPages ? Number(page) + 1 : null,
      previous: page > 1 ? Number(page) - 1 : null,
    };
  }

  async findOne(id: string): Promise<HelpCenterArticle> {
    const article = await this.articleRepository.findOne({
      where: { id },
      relations: this.articleRelations,
    });
    if (!article)
      throw new NotFoundException(`Article with ID ${id} not found`);
    return article;
  }

  async update(
    id: string,
    updateDto: UpdateHelpCenterArticleDto,
  ): Promise<HelpCenterArticle> {
    const article = await this.findOne(id);
    const {
      target_plan_ids,
      target_plan_variant_ids,
      target_access_pass_ids,
      ...rest
    } = updateDto;

    if (
      target_plan_variant_ids !== undefined ||
      target_plan_ids !== undefined
    ) {
      const { plans, variants } = await resolvePlanTargets(
        this.planRepository,
        this.planVariantRepository,
        { planIds: target_plan_ids, variantIds: target_plan_variant_ids },
      );
      article.targetPlans = plans;
      article.targetPlanVariants = variants;
    }

    if (target_access_pass_ids !== undefined) {
      article.targetAccessPasses = await resolveAccessPassTargets(
        this.accessPassPlanRepository,
        target_access_pass_ids,
      );
    }

    Object.assign(article, rest);
    return this.articleRepository.save(article);
  }

  async remove(id: string): Promise<void> {
    const article = await this.findOne(id);
    await this.articleRepository.remove(article);
  }
}
