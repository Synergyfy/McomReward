export type TrainingTargetAudience = 'participant' | 'business' | 'all';

export interface HelpCenterArticle {
  id: string;
  title: string;
  category: string;
  content: string;
  short_description: string;
  target_audience: TrainingTargetAudience;
  targetPlans?: { id: string; name: string }[];
  targetPlanVariants?: Array<{
    id: string;
    plan?: { id: string; name: string };
    tierLevel?: { id: string; name: string; sortOrder?: number };
  }>;
  targetPlanVariantIds?: string[];
  targetAccessPasses?: Array<{ id: string; name: string; durationDays?: number }>;
  targetAccessPassIds?: string[];
  createdAt: string;
}

export interface CreateHelpCenterArticleDto {
  title: string;
  category: string;
  content: string;
  short_description: string;
  target_audience: TrainingTargetAudience;
  target_plan_ids?: string[];
  target_plan_variant_ids?: string[];
  target_access_pass_ids?: string[];
}

export type UpdateHelpCenterArticleDto = Partial<CreateHelpCenterArticleDto>;

export interface GetHelpCenterArticlesParams {
  page?: number;
  limit?: number;
  title?: string;
  category?: string;
}

export interface HelpCenterArticleResponse {
  data: HelpCenterArticle[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}