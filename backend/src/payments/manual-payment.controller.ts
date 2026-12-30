import { Body, Controller, Get, Param, ParseUUIDPipe, Post, Req, UseGuards } from "@nestjs/common";
import { AuthGuard, AuthRequest } from "../auth/auth.guard";
import { StaffGuard } from "../auth/staff.guard";
import { ManualPaymentService } from "./manual-payment.service";

@Controller("manual-payments")
@UseGuards(AuthGuard)
export class ManualPaymentController {
  constructor(private readonly service: ManualPaymentService) {}
  @Post() submit(@Req() req: AuthRequest, @Body() body: unknown) {
    return this.service.submit(req.auth.user.id, body);
  }
  @Get("pass") pass(@Req() req: AuthRequest) { return this.service.getPass(req.auth.user.id); }
  @Post("pass") startPass(@Req() req: AuthRequest) { return this.service.startPass(req.auth.user.id); }
}
@Controller("admin/manual-payments")
@UseGuards(AuthGuard, StaffGuard)
export class AdminManualPaymentController {
  constructor(private readonly service: ManualPaymentService) {}
  @Post(":id") confirm(@Req() req: AuthRequest, @Param("id", ParseUUIDPipe) id: string, @Body() body: unknown) {
    return this.service.confirm(req.auth.user.id, id, body);
  }
}
