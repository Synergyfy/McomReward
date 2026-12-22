import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from "@nestjs/common";
import { InjectRepository } from "@nestjs/typeorm";
import { Repository, In } from "typeorm";
import { TrainingGuide } from "../entities/training-guide.entity";
import {
  CreateTrainingGuideDto,
  UpdateTrainingGuideDto,
  FilterTrainingGuideDto,
} from "../dto/training-guide.dto";
import { PaginationResult } from "../../../common/interfaces/pagination-result.interface";
import { Plan } from "../../plans/entities/plan.entity";
import { PlanVariant } from "../../plans/entities/plan-variant.entity";
import { resolvePlanTargets } from "../../plans/utils/plan-target.util";
import { AccessPassPlan } from "../../access-passes/entities/access-pass-plan.entity";
import { resolveAccessPassTargets } from "../../access-passes/utils/access-pass-target.util";
import { TrainingVideo } from "../entities/training-video.entity";
import { HelpCenterArticle } from "../entities/help-center-article.entity";

@Injectable()
export class TrainingGuideService {
  constructor(
    @InjectRepository(TrainingGuide)
    private readonly guideRepository: Repository<TrainingGuide>,
    @InjectRepository(Plan)
    private readonly planRepository: Repository<Plan>,
    @InjectRepository(PlanVariant)
    private readonly planVariantRepository: Repository<PlanVariant>,
    @InjectRepository(AccessPassPlan)
    private readonly accessPassPlanRepository: Repository<AccessPassPlan>,
    @InjectRepository(TrainingVideo)
    private readonly videoRepository: Repository<TrainingVideo>,
    @InjectRepository(HelpCenterArticle)
    private readonly articleRepository: Repository<HelpCenterArticle>,
  ) {}

  private readonly guideRelations = [
    "targetPlan",
    "targetPlanVariants",
    "targetPlanVariants.plan",
    "targetPlanVariants.tierLevel",
    "targetAccessPasses",
    "videos",
    "articles",
  ];

  private async resolveGuideTargets(
    targetPlanId?: string,
    targetPlanVariantIds?: string[],
  ) {
    return resolvePlanTargets(this.planRepository, this.planVariantRepository, {
      planIds: targetPlanId ? [targetPlanId] : undefined,
      variantIds: targetPlanVariantIds,
    });
  }

  async create(createDto: CreateTrainingGuideDto): Promise<TrainingGuide> {
    const {
      target_plan_id,
      target_plan_variant_ids,
      target_access_pass_ids,
      video_ids,
      article_ids,
      ...rest
    } = createDto;

    const { plans, variants } = await this.resolveGuideTargets(
      target_plan_id,
      target_plan_variant_ids,
    );
    const accessPasses = await resolveAccessPassTargets(
      this.accessPassPlanRepository,
      target_access_pass_ids,
    );

    if (variants.length === 0 && accessPasses.length === 0) {
      throw new BadRequestException(
        "At least one target plan variant or access pass is required.",
      );
    }

    const targetPlan = plans[0];

    const videos = video_ids?.length
      ? await this.videoRepository.findBy({ id: In(video_ids) })
      : [];

    const articles = article_ids?.length
      ? await this.articleRepository.findBy({ id: In(article_ids) })
      : [];

    const guide = this.guideRepository.create({
      ...rest,
      targetPlan,
      target_plan_id: targetPlan?.id,
      targetPlanVariants: variants,
      targetAccessPasses: accessPasses,
      videos,
      articles,
    });
    return this.guideRepository.save(guide);
  }

  async findAll(
    filterDto: FilterTrainingGuideDto,
  ): Promise<PaginationResult<TrainingGuide>> {
    const { page = 1, limit = 10, title, target_plan_id } = filterDto;
    const queryBuilder = this.guideRepository
      .createQueryBuilder("guide")
      .leftJoinAndSelect("guide.targetPlan", "plan")
      .leftJoinAndSelect("guide.targetPlanVariants", "variants")
      .leftJoinAndSelect("variants.plan", "variantPlan")
      .leftJoinAndSelect("variants.tierLevel", "variantTierLevel")
      .leftJoinAndSelect("guide.targetAccessPasses", "accessPasses")
      .leftJoinAndSelect("guide.videos", "videos")
      .leftJoinAndSelect("guide.articles", "articles");

    if (title) {
      queryBuilder.andWhere("guide.title ILIKE :title", {
        title: `%${title}%`,
      });
    }

    if (target_plan_id) {
      queryBuilder.andWhere("guide.target_plan_id = :target_plan_id", {
        target_plan_id,
      });
    }

    queryBuilder.orderBy("guide.created_at", "DESC");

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

  async findOne(id: string): Promise<TrainingGuide> {
    const guide = await this.guideRepository.findOne({
      where: { id },
      relations: this.guideRelations,
    });
    if (!guide)
      throw new NotFoundException(`Training guide with ID ${id} not found`);
    return guide;
  }

  async update(
    id: string,
    updateDto: UpdateTrainingGuideDto,
  ): Promise<TrainingGuide> {
    const guide = await this.findOne(id);
    const {
      target_plan_id,
      target_plan_variant_ids,
      target_access_pass_ids,
      video_ids,
      article_ids,
      ...rest
    } = updateDto;

    const hasPlanTargetUpdate =
      target_plan_variant_ids !== undefined ||
      target_plan_id !== undefined;
    const hasAccessPassTargetUpdate = target_access_pass_ids !== undefined;

    if (hasPlanTargetUpdate) {
      const { plans, variants } = await this.resolveGuideTargets(
        target_plan_id,
        target_plan_variant_ids,
      );
      const targetPlan = plans[0];
      guide.targetPlan = targetPlan;
      guide.target_plan_id = targetPlan?.id;
      guide.targetPlanVariants = variants;
    }

    if (hasAccessPassTargetUpdate) {
      guide.targetAccessPasses = await resolveAccessPassTargets(
        this.accessPassPlanRepository,
        target_access_pass_ids,
      );
    }

    if (hasPlanTargetUpdate || hasAccessPassTargetUpdate) {
      const variantCount = guide.targetPlanVariants?.length || 0;
      const accessPassCount = guide.targetAccessPasses?.length || 0;
      if (variantCount === 0 && accessPassCount === 0) {
        throw new BadRequestException(
          "At least one target plan variant or access pass is required.",
        );
      }
    }

    if (video_ids) {
      guide.videos = await this.videoRepository.findBy({ id: In(video_ids) });
    }

    if (article_ids) {
      guide.articles = await this.articleRepository.findBy({
        id: In(article_ids),
      });
    }

    Object.assign(guide, rest);
    return this.guideRepository.save(guide);
  }

  async remove(id: string): Promise<void> {
    const guide = await this.findOne(id);
    await this.guideRepository.remove(guide);
  }
}
