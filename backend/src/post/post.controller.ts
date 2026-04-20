import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  ParseIntPipe,
  Patch,
  Post,
  Query,
  UploadedFiles,
  UseGuards,
  UseInterceptors,
} from "@nestjs/common";
import { FilesInterceptor } from "@nestjs/platform-express";
import { CurrentUser } from "../auth/decorators/current-user.decorator";
import { JwtAuthGuard } from "../auth/guards/jwt-auth.guard";
import type { AccessTokenPayload } from "../auth/interfaces/auth-jwt-payload.interface";
import { CreatePostDto } from "./dto/create-post.dto";
import { FindPostsDto } from "./dto/find-posts.dto";
import { UpdatePostDto } from "./dto/update-post.dto";
import { PostService } from "./post.service";

type UploadFile = {
  buffer: Buffer;
  originalname: string;
  mimetype: string;
};

@Controller("posts")
export class PostController {
  constructor(private readonly postService: PostService) {}

  @Post()
  @UseGuards(JwtAuthGuard)
  @UseInterceptors(FilesInterceptor("files", 20))
  create(
    @CurrentUser() user: AccessTokenPayload,
    @Body() createPostDto: CreatePostDto,
    @UploadedFiles() files: UploadFile[],
  ) {
    return this.postService.create(user.sub, createPostDto, files);
  }

  @Get()
  findAll(@Query() query: FindPostsDto) {
    return this.postService.findAll(query);
  }

  @Patch(":id")
  @UseGuards(JwtAuthGuard)
  update(
    @CurrentUser() user: AccessTokenPayload,
    @Param("id", ParseIntPipe) id: number,
    @Body() updatePostDto: UpdatePostDto,
  ) {
    return this.postService.update(user.sub, id, updatePostDto);
  }

  @Patch(":id/files")
  @UseGuards(JwtAuthGuard)
  @UseInterceptors(FilesInterceptor("files", 20))
  addFiles(
    @CurrentUser() user: AccessTokenPayload,
    @Param("id", ParseIntPipe) id: number,
    @UploadedFiles() files: UploadFile[],
  ) {
    return this.postService.addFiles(user.sub, id, files);
  }

  @Delete(":postId/files/:fileId")
  @UseGuards(JwtAuthGuard)
  removeFile(
    @CurrentUser() user: AccessTokenPayload,
    @Param("postId", ParseIntPipe) postId: number,
    @Param("fileId", ParseIntPipe) fileId: number,
  ) {
    return this.postService.removeFile(user.sub, postId, fileId);
  }

  @Delete(":id")
  @UseGuards(JwtAuthGuard)
  remove(
    @CurrentUser() user: AccessTokenPayload,
    @Param("id", ParseIntPipe) id: number,
  ) {
    return this.postService.remove(user.sub, id);
  }
}
