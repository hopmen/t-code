import {
  Column,
  Entity,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
  RelationId,
} from "typeorm";
import { Post } from "./post.entity";

@Entity({ name: "post_files" })
export class PostFile {
  @PrimaryGeneratedColumn()
  id: number;

  @Column({ type: "varchar", length: 500 })
  fileUrl: string;

  @ManyToOne(() => Post, (post) => post.postFiles, {
    nullable: false,
    onDelete: "CASCADE",
  })
  @JoinColumn({ name: "postId" })
  post: Post;

  @RelationId((postFile: PostFile) => postFile.post)
  postId: number;
}
