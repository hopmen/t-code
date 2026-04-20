import { Injectable, UnauthorizedException } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { InjectRepository } from "@nestjs/typeorm";
import { JwtService } from "@nestjs/jwt";
import { Repository } from "typeorm";
import { Profile } from "../profile/entities/profile.entity";
import {
  AccessTokenPayload,
  RefreshTokenPayload,
} from "./interfaces/auth-jwt-payload.interface";

@Injectable()
export class AuthService {
  constructor(
    @InjectRepository(Profile)
    private readonly profileRepository: Repository<Profile>,
    private readonly jwtService: JwtService,
    private readonly configService: ConfigService,
  ) {}

  async login(email: string) {
    const profile = await this.profileRepository.findOneBy({ email });

    if (!profile) {
      throw new UnauthorizedException("Invalid email");
    }

    return this.buildTokenPair(profile.id, profile.email);
  }

  async refresh(refreshToken: string) {
    const refreshSecret = this.configService.get<string>(
      "REFRESH_TOKEN_SECRET",
      "refresh-secret",
    );

    let payload: RefreshTokenPayload;

    try {
      payload = await this.jwtService.verifyAsync<RefreshTokenPayload>(
        refreshToken,
        {
          secret: refreshSecret,
        },
      );
    } catch {
      throw new UnauthorizedException("Invalid refresh token");
    }

    const profile = await this.profileRepository.findOneBy({ id: payload.sub });

    if (!profile) {
      throw new UnauthorizedException("User not found");
    }

    return this.buildTokenPair(profile.id, profile.email);
  }

  async verifyAccessToken(accessToken: string): Promise<AccessTokenPayload> {
    const accessSecret = this.configService.get<string>(
      "ACCESS_TOKEN_SECRET",
      "access-secret",
    );

    try {
      return await this.jwtService.verifyAsync<AccessTokenPayload>(
        accessToken,
        {
          secret: accessSecret,
        },
      );
    } catch {
      throw new UnauthorizedException("Invalid access token");
    }
  }

  private async buildTokenPair(userId: number, email: string) {
    const accessSecret = this.configService.get<string>(
      "ACCESS_TOKEN_SECRET",
      "access-secret",
    );
    const refreshSecret = this.configService.get<string>(
      "REFRESH_TOKEN_SECRET",
      "refresh-secret",
    );

    const accessPayload: AccessTokenPayload = { sub: userId, email };
    const refreshPayload: RefreshTokenPayload = { sub: userId };

    const [accessToken, refreshToken] = await Promise.all([
      this.jwtService.signAsync(accessPayload, {
        secret: accessSecret,
        expiresIn: "15m",
      }),
      this.jwtService.signAsync(refreshPayload, {
        secret: refreshSecret,
        expiresIn: "7d",
      }),
    ]);

    return {
      accessToken,
      refreshToken,
    };
  }
}
