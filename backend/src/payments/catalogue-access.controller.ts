import { Body, Controller, Get, Post, Query, Req, UseGuards } from "@nestjs/common";
import { AuthGuard, AuthRequest } from "../auth/auth.guard";
import { StaffGuard } from "../auth/staff.guard";
import { pageInput, parse } from "../property/property.validation";
import { CatalogueAccessService } from "./catalogue-access.service";

@Controller("catalogue-access")
@UseGuards(AuthGuard)
export class CatalogueAccessController {
  constructor(private readonly access: CatalogueAccessService) {}
  @Get() status(@Req() req: AuthRequest) {
    return this.access.status(req.auth.user.id);
  }
  @Get("payments") list(@Req() req: AuthRequest, @Query() query: unknown) {
    return this.access.list(req.auth.user.id, parse(pageInput, query).cursor);
  }
  @Post("checkout") checkout(@Req() req: AuthRequest, @Body() body: unknown) {
    return this.access.checkout(req.auth.user.id, body);
  }
  @Post("verify") verify(@Req() req: AuthRequest, @Body("reference") reference: unknown) {
    return this.access.verify(req.auth.user.id, reference);
  }
}

@Controller("admin/catalogue-access")
@UseGuards(AuthGuard, StaffGuard)
export class AdminCatalogueAccessController {
  constructor(private readonly access: CatalogueAccessService) {}
  @Get("payments") list(@Req() req: AuthRequest, @Query() query: unknown) {
    return this.access.list(req.auth.user.id, parse(pageInput, query).cursor, true);
  }
  @Post("verify") verify(@Req() req: AuthRequest, @Body("reference") reference: unknown) {
    return this.access.verify(req.auth.user.id, reference, true);
  }
}
