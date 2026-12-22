import { NotFoundException } from "@nestjs/common";
import { In, Repository } from "typeorm";
import { AccessPassPlan } from "../entities/access-pass-plan.entity";

/**
 * Resolves admin-selected access pass targets. Access passes have no
 * variants, so the resolved entities are used directly.
 */
export async function resolveAccessPassTargets(
  accessPassRepository: Repository<AccessPassPlan>,
  accessPassIds?: string[],
  notFoundMessage = "One or more access passes not found",
): Promise<AccessPassPlan[]> {
  if (accessPassIds === undefined) {
    return [];
  }

  const uniqueIds = Array.from(new Set(accessPassIds));
  if (uniqueIds.length === 0) {
    return [];
  }

  const passes = await accessPassRepository.find({
    where: { id: In(uniqueIds) },
  });

  if (passes.length !== uniqueIds.length) {
    throw new NotFoundException(notFoundMessage);
  }

  return passes;
}
