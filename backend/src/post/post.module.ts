import { Module } from "@nestjs/common";
import { TypeOrmModule } from "@nestjs/typeorm";
import { AuthModule } from "../auth/auth.module";
import { JwtAuthGuard } from "../auth/guards/jwt-auth.guard";
import { Profile } from "../profile/entities/profile.entity";
import { PostController } from "./post.controller";
import { PostFile } from "./entities/post-file.entity";
import { Post } from "./entities/post.entity";
import { PostService } from "./post.service";

@Module({
  imports: [AuthModule, TypeOrmModule.forFeature([Post, PostFile, Profile])],
  controllers: [PostController],
  providers: [PostService, JwtAuthGuard],
})
export class PostModule {}
