import {
  Body,
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Post,
  Query,
  Req,
  UseGuards,
} from "@nestjs/common";
import { AuthGuard, AuthRequest } from "../auth/auth.guard";
import { StaffGuard } from "../auth/staff.guard";
import { FencingService } from "./fencing.service";

@Controller("fencing-tagging")
@UseGuards(AuthGuard)
export class FencingController {
  constructor(private readonly service: FencingService) {}
  @Get("plots") plots(@Req() req: AuthRequest) {
    return this.service.plots(req.auth.user.id);
  }
  @Get() list(@Req() req: AuthRequest, @Query() query: unknown) {
    return this.service.list(req.auth.user.id, query);
  }
  @Post() create(@Req() req: AuthRequest, @Body() body: unknown) {
    return this.service.create(req.auth.user.id, body);
  }
  @Post(":id") update(
    @Req() req: AuthRequest,
    @Param("id", ParseUUIDPipe) id: string,
    @Body() body: unknown,
  ) {
    return this.service.update(req.auth.user.id, id, body);
  }
}
@Controller("admin/fencing-tagging")
@UseGuards(AuthGuard, StaffGuard)
export class AdminFencingController {
  constructor(private readonly service: FencingService) {}
  @Get() list(@Req() req: AuthRequest, @Query() query: unknown) {
    return this.service.list(req.auth.user.id, query, true);
  }
  @Post(":id") update(
    @Req() req: AuthRequest,
    @Param("id", ParseUUIDPipe) id: string,
    @Body() body: unknown,
  ) {
    return this.service.update(req.auth.user.id, id, body, true);
  }
}
