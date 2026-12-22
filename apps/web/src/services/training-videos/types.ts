export interface TrainingVideo {
  id: string;
  title: string;
  description: string;
  videoUrl: string; // Mapped from video_url
  coverImage?: string; // Mapped from cover_image
  targetAudience: 'business' | 'participant'; // Mapped from target_audience
  targetPlanIds?: string[]; // Mapped from target_plan_ids
  targetPlanVariantIds?: string[]; // Mapped from target_plan_variant_ids
  targetPlanVariants?: Array<{
    id: string;
    plan?: { id: string; name: string };
    tierLevel?: { id: string; name: string; sortOrder?: number };
  }>;
  targetAccessPassIds?: string[];
  targetAccessPasses?: Array<{ id: string; name: string; durationDays?: number }>;
  createdAt: string; // Mapped from created_at
}

export interface CreateTrainingVideoDto {
  title: string;
  description: string;
  video_url: string;
  cover_image?: string;
  target_audience: 'business' | 'participant';
  target_plan_ids?: string[];
  target_plan_variant_ids?: string[];
  target_access_pass_ids?: string[];
}

export interface GetTrainingVideosParams {
  page?: number;
  limit?: number;
  target_audience?: 'business' | 'participant';
  title?: string;
}

export interface TrainingVideoResponse {
  items: TrainingVideo[];
  meta: {
    itemCount: number;
    totalItems: number;
    itemsPerPage: number;
    totalPages: number;
    currentPage: number;
  };
}
