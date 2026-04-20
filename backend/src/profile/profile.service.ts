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
import { UpdateProfileDto } from "./dto/update-profile.dto";
import { Profile } from "./entities/profile.entity";

type AvatarUpload = {
  buffer: Buffer;
  originalname: string;
  mimetype: string;
};

@Injectable()
export class ProfileService {
  constructor(
    @InjectRepository(Profile)
    private readonly profileRepository: Repository<Profile>,
  ) {}

  async findOne(id: number, requesterId: number): Promise<Profile> {
    this.assertOwnership(id, requesterId);

    const profile = await this.profileRepository.findOneBy({ id });

    if (!profile) {
      throw new NotFoundException(`Profile with id=${id} not found`);
    }

    return profile;
  }

  async update(
    id: number,
    requesterId: number,
    updateProfileDto: UpdateProfileDto,
  ): Promise<Profile> {
    const profile = await this.findOne(id, requesterId);

    Object.assign(profile, updateProfileDto);

    return this.profileRepository.save(profile);
  }

  async uploadAvatar(
    id: number,
    requesterId: number,
    avatar: AvatarUpload,
  ): Promise<Profile> {
    if (!avatar) {
      throw new BadRequestException("Avatar file is required");
    }

    if (!avatar.mimetype.startsWith("image/")) {
      throw new BadRequestException("Avatar must be an image");
    }

    const profile = await this.findOne(id, requesterId);
    const avatarDir = join(process.cwd(), "uploads", "avatar");

    await mkdir(avatarDir, { recursive: true });

    const extension = extname(avatar.originalname) || ".jpg";
    const fileName = `${id}-${Date.now()}-${Math.round(Math.random() * 1_000_000)}${extension}`;
    const relativePath = `uploads/avatar/${fileName}`;
    const absolutePath = join(process.cwd(), relativePath);

    await writeFile(absolutePath, avatar.buffer);

    if (profile.avatarUrl) {
      await this.safeDeleteFile(profile.avatarUrl);
    }

    profile.avatarUrl = relativePath;
    return this.profileRepository.save(profile);
  }

  async removeAvatar(id: number, requesterId: number): Promise<Profile> {
    const profile = await this.findOne(id, requesterId);

    if (!profile.avatarUrl) {
      return profile;
    }

    await this.safeDeleteFile(profile.avatarUrl);
    profile.avatarUrl = null;

    return this.profileRepository.save(profile);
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

  private assertOwnership(profileId: number, requesterId: number): void {
    if (profileId !== requesterId) {
      throw new ForbiddenException("You cannot access or modify this profile");
    }
  }
}
