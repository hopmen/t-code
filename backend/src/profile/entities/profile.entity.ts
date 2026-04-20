import { Column, Entity, OneToMany, PrimaryGeneratedColumn } from "typeorm";
import { Post } from "../../post/entities/post.entity";

@Entity({ name: "profiles" })
export class Profile {
  @PrimaryGeneratedColumn()
  id: number;

  @Column({ type: "varchar", length: 150 })
  fullName: string;

  @Column({ type: "date" })
  birthDate: string;

  @Column({ type: "text", default: "" })
  about: string;

  @Column({ type: "varchar", length: 255, unique: true })
  email: string;

  @Column({ type: "varchar", length: 32 })
  phone: string;

  @Column({ type: "varchar", length: 500, nullable: true })
  avatarUrl: string | null;

  @OneToMany(() => Post, (post) => post.profile)
  posts: Post[];
}
