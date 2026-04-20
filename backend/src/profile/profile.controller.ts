import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  ParseIntPipe,
  Patch,
  UploadedFile,
  UseGuards,
  UseInterceptors,
} from "@nestjs/common";
import { FileInterceptor } from "@nestjs/platform-express";
import { CurrentUser } from "../auth/decorators/current-user.decorator";
import { JwtAuthGuard } from "../auth/guards/jwt-auth.guard";
import type { AccessTokenPayload } from "../auth/interfaces/auth-jwt-payload.interface";
import { UpdateProfileDto } from "./dto/update-profile.dto";
import { ProfileService } from "./profile.service";

type AvatarUpload = {
  buffer: Buffer;
  originalname: string;
  mimetype: string;
};

@Controller("profile")
@UseGuards(JwtAuthGuard)
export class ProfileController {
  constructor(private readonly profileService: ProfileService) {}

  @Get(":id")
  findOne(
    @CurrentUser() user: AccessTokenPayload,
    @Param("id", ParseIntPipe) id: number,
  ) {
    return this.profileService.findOne(id, user.sub);
  }

  @Patch(":id")
  update(
    @CurrentUser() user: AccessTokenPayload,
    @Param("id", ParseIntPipe) id: number,
    @Body() updateProfileDto: UpdateProfileDto,
  ) {
    return this.profileService.update(id, user.sub, updateProfileDto);
  }

  @Patch(":id/avatar")
  @UseInterceptors(FileInterceptor("avatar"))
  uploadAvatar(
    @CurrentUser() user: AccessTokenPayload,
    @Param("id", ParseIntPipe) id: number,
    @UploadedFile() avatar: AvatarUpload,
  ) {
    return this.profileService.uploadAvatar(id, user.sub, avatar);
  }

  @Delete(":id/avatar")
  removeAvatar(
    @CurrentUser() user: AccessTokenPayload,
    @Param("id", ParseIntPipe) id: number,
  ) {
    return this.profileService.removeAvatar(id, user.sub);
  }
}
