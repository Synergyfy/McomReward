import {
  Controller,
  Get,
  Post,
  Body,
  Patch,
  Param,
  Delete,
} from "@nestjs/common";
import { PlansService } from "./plans.service";
import { CreatePlanDto } from "./dto/create-plan.dto";
import { UpdatePlanDto } from "./dto/update-plan.dto";
import { AddPlanPriceDto } from "./dto/add-plan-price.dto";
import {
  PLAN_ORDER_MODES,
  ReorderPlansDto,
  UpdatePlanOrderDto,
} from "./dto/plan-order.dto";
import { Roles } from "../../common/decorators/roles.decorator";
import { Role } from "../../common/role.enum";
import { Public } from "../../common/decorators/public.decorator";
import {
  ApiTags,
  ApiOperation,
  ApiResponse,
  ApiBearerAuth,
} from "@nestjs/swagger";

@ApiTags("Plans")
@Controller("plans")
export class PlansController {
  constructor(private readonly plansService: PlansService) {}

  @Post()
  @Roles(Role.Admin)
  @ApiBearerAuth()
  @ApiOperation({
    summary: "Create a new plan with 3 atomic variants (Admin only)",
  })
  @ApiResponse({ status: 201, description: "Plan and 3 variants created" })
  create(@Body() createPlanDto: CreatePlanDto) {
    return this.plansService.create(createPlanDto);
  }

  @Get()
  @Public()
  @ApiOperation({ summary: "Get all active plans with 3 duration variants" })
  @ApiResponse({ status: 200, description: "Return active plans" })
  findAll() {
    return this.plansService.findAll();
  }

  @Get("admin")
  @Roles(Role.Admin)
  @ApiBearerAuth()
  @ApiOperation({ summary: "Get all plans for admin dashboard" })
  @ApiResponse({
    status: 200,
    description: "Return all plans including inactive",
  })
  findAllAdmin() {
    return this.plansService.findAllAdmin();
  }

  @Get("admin/breakdown")
  @Roles(Role.Admin)
  @ApiBearerAuth()
  @ApiOperation({ summary: "Get business count breakdown by plan (Admin)" })
  getBreakdown() {
    return this.plansService.getPlanBreakdown();
  }

  @Get("admin/order")
  @Roles(Role.Admin)
  @ApiBearerAuth()
  @ApiOperation({ summary: "Get the global plan display order setting" })
  @ApiResponse({
    status: 200,
    description: "Return plan order mode and options",
  })
  async getOrderMode() {
    const mode = await this.plansService.getOrderMode();
    return { mode, options: PLAN_ORDER_MODES };
  }

  @Patch("admin/order")
  @Roles(Role.Admin)
  @ApiBearerAuth()
  @ApiOperation({ summary: "Update the global plan display order setting" })
  @ApiResponse({ status: 200, description: "Plan order mode updated" })
  async updateOrderMode(@Body() dto: UpdatePlanOrderDto) {
    const mode = await this.plansService.setOrderMode(dto.mode);
    return { mode };
  }

  @Patch("admin/reorder")
  @Roles(Role.Admin)
  @ApiBearerAuth()
  @ApiOperation({ summary: "Save a custom drag-and-drop plan order" })
  @ApiResponse({ status: 200, description: "Custom plan order saved" })
  async reorderPlans(@Body() dto: ReorderPlansDto) {
    await this.plansService.reorder(dto.planIds);
    return { planIds: dto.planIds };
  }

  @Get("schema")
  @Public()
  @ApiOperation({ summary: "Get capabilities & quotas schema" })
  @ApiResponse({ status: 200, description: "Return schema" })
  getSchema() {
    return this.plansService.getPlanSchema();
  }

  @Get(":id")
  @Public()
  @ApiOperation({ summary: "Get plan by ID" })
  @ApiResponse({ status: 200, description: "Return plan" })
  findOne(@Param("id") id: string) {
    return this.plansService.findOne(id);
  }

  @Patch(":id")
  @Roles(Role.Admin)
  @ApiBearerAuth()
  @ApiOperation({ summary: "Update plan (Admin only)" })
  @ApiResponse({ status: 200, description: "Plan updated" })
  update(@Param("id") id: string, @Body() updatePlanDto: UpdatePlanDto) {
    return this.plansService.update(id, updatePlanDto);
  }

  @Delete(":id")
  @Roles(Role.Admin)
  @ApiBearerAuth()
  @ApiOperation({ summary: "Soft delete / deactivate plan (Admin only)" })
  @ApiResponse({ status: 200, description: "Plan deactivated" })
  remove(@Param("id") id: string) {
    return this.plansService.remove(id);
  }

  @Post("variants/:variantId/prices")
  @Roles(Role.Admin)
  @ApiBearerAuth()
  @ApiOperation({ summary: "Add versioned price to a variant (Admin only)" })
  @ApiResponse({
    status: 201,
    description: "New price active, previous price archived",
  })
  addPrice(
    @Param("variantId") variantId: string,
    @Body() addPriceDto: AddPlanPriceDto,
  ) {
    return this.plansService.addVariantPrice(variantId, addPriceDto);
  }
}
