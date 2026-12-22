export interface TrainingGuideResource {
  id: string;
  title: string;
}

export interface TrainingGuide {
  id: string;
  title: string;
  description: string;
  target_plan_id?: string;
  targetPlan?: { id: string; name: string };
  targetPlanVariantIds?: string[];
  targetPlanVariants?: Array<{
    id: string;
    plan?: { id: string; name: string };
    tierLevel?: { id: string; name: string; sortOrder?: number };
  }>;
  targetAccessPassIds?: string[];
  targetAccessPasses?: Array<{ id: string; name: string; durationDays?: number }>;
  videos?: TrainingGuideResource[];
  articles?: TrainingGuideResource[];
  createdAt: string;
}

export interface CreateTrainingGuideDto {
  title: string;
  description: string;
  target_plan_id?: string;
  target_plan_variant_ids?: string[];
  target_access_pass_ids?: string[];
  video_ids?: string[];
  article_ids?: string[];
}

export type UpdateTrainingGuideDto = Partial<CreateTrainingGuideDto>;

export interface GetTrainingGuidesParams {
  page?: number;
  limit?: number;
  title?: string;
  target_plan_id?: string;
}

export interface TrainingGuideResponse {
  data: TrainingGuide[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}