import {
  Column,
  Entity,
  JoinColumn,
  ManyToOne,
  OneToMany,
  PrimaryGeneratedColumn,
  RelationId,
} from "typeorm";
import { Profile } from "../../profile/entities/profile.entity";
import { PostFile } from "./post-file.entity";

@Entity({ name: "posts" })
export class Post {
  @PrimaryGeneratedColumn()
  id: number;

  @Column({ type: "text" })
  text: string;

  @Column({ type: "timestamp", default: () => "CURRENT_TIMESTAMP" })
  publishedAt: Date;

  @ManyToOne(() => Profile, (profile) => profile.posts, {
    nullable: false,
    onDelete: "CASCADE",
  })
  @JoinColumn({ name: "profileId" })
  profile: Profile;

  @RelationId((post: Post) => post.profile)
  profileId: number;

  @OneToMany(() => PostFile, (postFile) => postFile.post, {
    cascade: true,
    orphanedRowAction: "delete",
  })
  postFiles: PostFile[];
}
