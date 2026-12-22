import { Injectable, NotFoundException } from "@nestjs/common";
import { InjectRepository } from "@nestjs/typeorm";
import { Repository } from "typeorm";
import { TrainingVideo } from "../entities/training-video.entity";
import {
  CreateTrainingVideoDto,
  UpdateTrainingVideoDto,
  FilterTrainingVideoDto,
} from "../dto/training-video.dto";
import { PaginationResult } from "../../../common/interfaces/pagination-result.interface";
import { Plan } from "../../plans/entities/plan.entity";
import { PlanVariant } from "../../plans/entities/plan-variant.entity";
import { resolvePlanTargets } from "../../plans/utils/plan-target.util";
import { AccessPassPlan } from "../../access-passes/entities/access-pass-plan.entity";
import { resolveAccessPassTargets } from "../../access-passes/utils/access-pass-target.util";

@Injectable()
export class TrainingVideoService {
  constructor(
    @InjectRepository(TrainingVideo)
    private readonly trainingVideoRepository: Repository<TrainingVideo>,
    @InjectRepository(Plan)
    private readonly planRepository: Repository<Plan>,
    @InjectRepository(PlanVariant)
    private readonly planVariantRepository: Repository<PlanVariant>,
    @InjectRepository(AccessPassPlan)
    private readonly accessPassPlanRepository: Repository<AccessPassPlan>,
  ) {}

  private readonly videoRelations = [
    "targetPlans",
    "targetPlanVariants",
    "targetPlanVariants.plan",
    "targetPlanVariants.tierLevel",
    "targetAccessPasses",
  ];

  async create(createDto: CreateTrainingVideoDto): Promise<TrainingVideo> {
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

    const video = this.trainingVideoRepository.create({
      ...rest,
      targetPlans: plans,
      targetPlanVariants: variants,
      targetAccessPasses: accessPasses,
    });
    return this.trainingVideoRepository.save(video);
  }

  async findAll(
    filterDto: FilterTrainingVideoDto,
  ): Promise<PaginationResult<TrainingVideo>> {
    const { page = 1, limit = 10, target_audience, title } = filterDto;
    const queryBuilder = this.trainingVideoRepository
      .createQueryBuilder("video")
      .leftJoinAndSelect("video.targetPlans", "plans")
      .leftJoinAndSelect("video.targetPlanVariants", "variants")
      .leftJoinAndSelect("variants.plan", "variantPlan")
      .leftJoinAndSelect("variants.tierLevel", "variantTierLevel")
      .leftJoinAndSelect("video.targetAccessPasses", "accessPasses");

    if (target_audience) {
      queryBuilder.andWhere("video.target_audience = :target_audience", {
        target_audience,
      });
    }

    if (title) {
      queryBuilder.andWhere("video.title ILIKE :title", {
        title: `%${title}%`,
      });
    }

    queryBuilder.orderBy("video.created_at", "DESC");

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

  async findOne(id: string): Promise<TrainingVideo> {
    const video = await this.trainingVideoRepository.findOne({
      where: { id },
      relations: this.videoRelations,
    });
    if (!video)
      throw new NotFoundException(`Training video with ID ${id} not found`);
    return video;
  }

  async update(
    id: string,
    updateDto: UpdateTrainingVideoDto,
  ): Promise<TrainingVideo> {
    const video = await this.findOne(id);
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
      video.targetPlans = plans;
      video.targetPlanVariants = variants;
    }

    if (target_access_pass_ids !== undefined) {
      video.targetAccessPasses = await resolveAccessPassTargets(
        this.accessPassPlanRepository,
        target_access_pass_ids,
      );
    }

    Object.assign(video, rest);
    return this.trainingVideoRepository.save(video);
  }

  async remove(id: string): Promise<void> {
    const video = await this.findOne(id);
    await this.trainingVideoRepository.remove(video);
  }
}
