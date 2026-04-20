import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from "@nestjs/common";
import { mkdir, unlink, writeFile } from "node:fs/promises";
import { extname, join } from "node:path";
import { InjectRepository } from "@nestjs/typeorm";
import { Repository } from "typeorm";
import { Profile } from "../profile/entities/profile.entity";
import { CreatePostDto } from "./dto/create-post.dto";
import { FindPostsDto } from "./dto/find-posts.dto";
import { UpdatePostDto } from "./dto/update-post.dto";
import { PostFile } from "./entities/post-file.entity";
import { Post } from "./entities/post.entity";

@Injectable()
export class PostService {
  constructor(
    @InjectRepository(Post)
    private readonly postRepository: Repository<Post>,
    @InjectRepository(PostFile)
    private readonly postFileRepository: Repository<PostFile>,
    @InjectRepository(Profile)
    private readonly profileRepository: Repository<Profile>,
  ) {}

  async create(
    profileId: number,
    createPostDto: CreatePostDto,
    files: UploadFile[],
  ): Promise<Post> {
    const profile = await this.profileRepository.findOneBy({ id: profileId });

    if (!profile) {
      throw new NotFoundException(`Profile with id=${profileId} not found`);
    }

    const post = this.postRepository.create({
      text: createPostDto.text,
      publishedAt: createPostDto.publishedAt
        ? new Date(createPostDto.publishedAt)
        : undefined,
      profile,
    });

    const savedPost = await this.postRepository.save(post);

    if (files?.length) {
      const postFiles = await this.saveFiles(savedPost.id, files);
      await this.postFileRepository.save(
        postFiles.map((postFile) => ({ ...postFile, post: savedPost })),
      );
    }

    return this.findOne(savedPost.id);
  }

  async findAll(query: FindPostsDto): Promise<{ data: Post[]; total: number }> {
    const qb = this.postRepository
      .createQueryBuilder("post")
      .leftJoinAndSelect("post.profile", "profile")
      .leftJoinAndSelect("post.postFiles", "postFiles");

    if (query.profileId) {
      qb.andWhere("post.profileId = :profileId", {
        profileId: query.profileId,
      });
    }

    if (query.text) {
      qb.andWhere("post.text ILIKE :text", { text: `%${query.text}%` });
    }

    if (query.dateFrom) {
      qb.andWhere("post.publishedAt >= :dateFrom", {
        dateFrom: new Date(query.dateFrom),
      });
    }

    if (query.dateTo) {
      qb.andWhere("post.publishedAt <= :dateTo", {
        dateTo: new Date(query.dateTo),
      });
    }

    qb.orderBy(
      "post.publishedAt",
      (query.sortByDate ?? "desc").toUpperCase() as "ASC" | "DESC",
    );
    qb.take(query.limit ?? 20);
    qb.skip(query.offset ?? 0);

    const [data, total] = await qb.getManyAndCount();

    return { data, total };
  }

  async update(
    profileId: number,
    id: number,
    updatePostDto: UpdatePostDto,
  ): Promise<Post> {
    const post = await this.findOne(id);
    this.assertOwnership(post, profileId);

    Object.assign(post, {
      publishedAt: updatePostDto.publishedAt
        ? new Date(updatePostDto.publishedAt)
        : post.publishedAt,
      text: updatePostDto.text ?? post.text,
    });

    return this.postRepository.save(post);
  }

  async addFiles(
    profileId: number,
    postId: number,
    files: UploadFile[],
  ): Promise<Post> {
    if (!files?.length) {
      throw new BadRequestException("At least one file is required");
    }

    const post = await this.findOne(postId);
    this.assertOwnership(post, profileId);

    const postFiles = await this.saveFiles(post.id, files);
    await this.postFileRepository.save(
      postFiles.map((postFile) => ({ ...postFile, post })),
    );

    return this.findOne(postId);
  }

  async removeFile(
    profileId: number,
    postId: number,
    fileId: number,
  ): Promise<Post> {
    const post = await this.findOne(postId);
    this.assertOwnership(post, profileId);

    const postFile = post.postFiles.find((file) => file.id === fileId);

    if (!postFile) {
      throw new NotFoundException(
        `Post file with id=${fileId} not found in post ${postId}`,
      );
    }

    await this.safeDeleteFile(postFile.fileUrl);
    await this.postFileRepository.remove(postFile);

    return this.findOne(postId);
  }

  async remove(profileId: number, id: number): Promise<void> {
    const post = await this.findOne(id);
    this.assertOwnership(post, profileId);
    await this.deleteFiles(post.postFiles);
    await this.postRepository.remove(post);
  }

  private async findOne(id: number): Promise<Post> {
    const post = await this.postRepository.findOne({
      where: { id },
      relations: { postFiles: true, profile: true },
    });

    if (!post) {
      throw new NotFoundException(`Post with id=${id} not found`);
    }

    return post;
  }

  private assertOwnership(post: Post, profileId: number) {
    if (post.profile.id !== profileId) {
      throw new ForbiddenException("You cannot modify this post");
    }
  }

  private async saveFiles(
    postId: number,
    files: UploadFile[],
  ): Promise<PostFile[]> {
    const uploadDir = join(process.cwd(), "uploads", "postfile");
    await mkdir(uploadDir, { recursive: true });

    const result: PostFile[] = [];

    for (const file of files) {
      if (!file.mimetype.startsWith("image/")) {
        throw new BadRequestException("Only image files are allowed");
      }

      const extension = extname(file.originalname) || ".jpg";
      const fileName = `${postId}-${Date.now()}-${Math.round(Math.random() * 1_000_000)}${extension}`;
      const relativePath = `uploads/postfile/${fileName}`;
      const absolutePath = join(process.cwd(), relativePath);

      await writeFile(absolutePath, file.buffer);

      const postFile = new PostFile();
      postFile.fileUrl = relativePath;
      result.push(postFile);
    }

    return result;
  }

  private async deleteFiles(files: PostFile[]): Promise<void> {
    for (const file of files) {
      await this.safeDeleteFile(file.fileUrl);
    }
  }

  private async safeDeleteFile(relativePath: string): Promise<void> {
    const absolutePath = join(process.cwd(), relativePath);

    try {
      await unlink(absolutePath);
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code !== "ENOENT") {
        throw error;
      }
    }
  }
}

type UploadFile = {
  buffer: Buffer;
  originalname: string;
  mimetype: string;
};
