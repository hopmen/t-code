import {
  DeleteOutlined,
  EditOutlined,
  InboxOutlined,
  MoreOutlined,
} from "@ant-design/icons";
import { useEffect, useMemo, useRef, useState } from "react";
import {
  useInfiniteQuery,
  useMutation,
  useQueryClient,
} from "@tanstack/react-query";
import {
  Alert,
  Avatar,
  Button,
  Card,
  Dropdown,
  Empty,
  Form,
  Image,
  Input,
  List,
  Modal,
  Skeleton,
  Spin,
  Space,
  Typography,
  Upload,
  message,
} from "antd";
import type { UploadFile } from "antd/es/upload/interface";
import type { MenuProps } from "antd";
import {
  addPostFiles,
  deletePost,
  deletePostFile,
  getPosts,
  type FeedPost,
  type PostsSortOrder,
  updatePost,
} from "../shared/postsApi";

type PostFeedProps = {
  profileId: number | null;
  searchText: string;
  sortByDate: PostsSortOrder;
};

const MAX_POST_IMAGES = 6;
const POSTS_PAGE_SIZE = 10;

export function PostFeed({ profileId, searchText, sortByDate }: PostFeedProps) {
  const [editingPost, setEditingPost] = useState<FeedPost | null>(null);
  const [newFileList, setNewFileList] = useState<UploadFile[]>([]);
  const [removedFileIds, setRemovedFileIds] = useState<number[]>([]);
  const [editForm] = Form.useForm<{ text: string }>();
  const loadMoreRef = useRef<HTMLDivElement | null>(null);
  const queryClient = useQueryClient();
  const {
    data,
    isLoading,
    isError,
    error,
    refetch,
    fetchNextPage,
    hasNextPage,
    isFetchingNextPage,
  } = useInfiniteQuery({
    queryKey: ["posts", profileId, searchText, sortByDate],
    initialPageParam: 0,
    queryFn: ({ pageParam }) =>
      getPosts({
        profileId: profileId as number,
        text: searchText || undefined,
        sortByDate,
        limit: POSTS_PAGE_SIZE,
        offset: pageParam,
      }),
    enabled: Boolean(profileId),
    getNextPageParam: (lastPage, allPages) => {
      const loadedCount = allPages.reduce(
        (total, page) => total + page.data.length,
        0,
      );
      return loadedCount < lastPage.total ? loadedCount : undefined;
    },
  });

  const flatPosts = useMemo(
    () => data?.pages.flatMap((page) => page.data) ?? [],
    [data],
  );

  useEffect(() => {
    if (!loadMoreRef.current || !hasNextPage) {
      return;
    }

    const node = loadMoreRef.current;
    const observer = new IntersectionObserver(
      (entries) => {
        const firstEntry = entries[0];
        if (firstEntry?.isIntersecting && hasNextPage && !isFetchingNextPage) {
          void fetchNextPage();
        }
      },
      { rootMargin: "300px" },
    );

    observer.observe(node);

    return () => {
      observer.disconnect();
    };
  }, [fetchNextPage, hasNextPage, flatPosts.length, isFetchingNextPage]);

  const deletePostMutation = useMutation({
    mutationFn: deletePost,
    onSuccess: () => {
      message.success("Пост удалён");
      void queryClient.invalidateQueries({ queryKey: ["posts"] });
    },
    onError: (mutationError) => {
      message.error(
        mutationError instanceof Error
          ? mutationError.message
          : "Не удалось удалить пост",
      );
    },
  });

  const editPostMutation = useMutation({
    mutationFn: async ({
      postId,
      text,
      addedFiles,
      deletedFileIds,
    }: {
      postId: number;
      text: string;
      addedFiles: File[];
      deletedFileIds: number[];
    }) => {
      await updatePost(postId, { text });

      if (deletedFileIds.length > 0) {
        await Promise.all(
          deletedFileIds.map((fileId) => deletePostFile(postId, fileId)),
        );
      }

      if (addedFiles.length > 0) {
        await addPostFiles(postId, addedFiles);
      }
    },
    onSuccess: () => {
      message.success("Пост обновлён");
      setEditingPost(null);
      setNewFileList([]);
      setRemovedFileIds([]);
      editForm.resetFields();
      void queryClient.invalidateQueries({ queryKey: ["posts"] });
    },
    onError: (mutationError) => {
      message.error(
        mutationError instanceof Error
          ? mutationError.message
          : "Не удалось обновить пост",
      );
    },
  });

  const openEditModal = (post: FeedPost) => {
    setEditingPost(post);
    setNewFileList([]);
    setRemovedFileIds([]);
    editForm.setFieldsValue({ text: post.text });
  };

  const onSavePost = async () => {
    if (!editingPost) {
      return;
    }

    const values = await editForm.validateFields();
    const addedFiles = newFileList.flatMap((file) =>
      file.originFileObj ? [file.originFileObj as File] : [],
    );

    editPostMutation.mutate({
      postId: editingPost.id,
      text: values.text,
      addedFiles,
      deletedFileIds: removedFileIds,
    });
  };

  const visibleEditingImages = (editingPost?.images ?? []).filter(
    (image) => !removedFileIds.includes(image.id),
  );
  const remainingSlots = Math.max(
    0,
    MAX_POST_IMAGES - visibleEditingImages.length,
  );

  if (isLoading) {
    return <Skeleton active paragraph={{ rows: 5 }} />;
  }

  if (isError) {
    return (
      <Card className="fb-card">
        <Alert
          type="error"
          showIcon
          message={
            error instanceof Error ? error.message : "Ошибка загрузки постов"
          }
          action={
            <Button size="small" onClick={() => refetch()}>
              Повторить
            </Button>
          }
        />
      </Card>
    );
  }

  if (flatPosts.length === 0) {
    return (
      <Card className="fb-card">
        <Empty description="Постов пока нет" />
      </Card>
    );
  }

  return (
    <>
      <List
        dataSource={flatPosts}
        split={false}
        renderItem={(item) => (
          <List.Item style={{ padding: 0, marginBottom: 12, width: "100%" }}>
            <Card className="fb-card post-card">
              <div className="post-head">
                <Space>
                  <Avatar src={item.authorAvatar ?? undefined} />
                  <div>
                    <Typography.Text strong>{item.authorName}</Typography.Text>
                    <br />
                    <Typography.Text type="secondary" style={{ fontSize: 12 }}>
                      {new Date(item.createdAt).toLocaleDateString("ru-RU")}
                    </Typography.Text>
                  </div>
                </Space>
                <Dropdown
                  trigger={["click"]}
                  menu={{
                    items: [
                      {
                        key: "edit",
                        label: "Редактировать",
                        icon: <EditOutlined />,
                      },
                      {
                        key: "delete",
                        label: "Удалить",
                        icon: <DeleteOutlined />,
                        danger: true,
                      },
                    ] satisfies MenuProps["items"],
                    onClick: ({ key }) => {
                      if (key === "edit") {
                        openEditModal(item);
                      }
                      if (key === "delete") {
                        deletePostMutation.mutate(item.id);
                      }
                    },
                  }}
                >
                  <Button
                    type="text"
                    icon={<MoreOutlined />}
                    loading={
                      deletePostMutation.isPending &&
                      deletePostMutation.variables === item.id
                    }
                  />
                </Dropdown>
              </div>

              <Typography.Paragraph style={{ marginTop: 12, marginBottom: 12 }}>
                {item.text}
              </Typography.Paragraph>

              {item.images.length > 0 ? (
                <Image.PreviewGroup>
                  <div
                    className={`post-images-grid images-${Math.min(item.images.length, MAX_POST_IMAGES)}`}
                  >
                    {item.images.slice(0, MAX_POST_IMAGES).map((image) => (
                      <div key={image.id} className="post-image-cell">
                        <Image
                          src={image.url}
                          alt="post"
                          width="100%"
                          height="100%"
                          style={{ objectFit: "cover" }}
                        />
                      </div>
                    ))}
                  </div>
                </Image.PreviewGroup>
              ) : null}
            </Card>
          </List.Item>
        )}
      />

      <div ref={loadMoreRef} className="posts-load-more-trigger">
        {isFetchingNextPage ? <Spin size="small" /> : null}
      </div>

      <Modal
        title="Редактировать пост"
        open={Boolean(editingPost)}
        onCancel={() => {
          setEditingPost(null);
          setNewFileList([]);
          setRemovedFileIds([]);
        }}
        onOk={() => {
          void onSavePost();
        }}
        okText="Сохранить"
        cancelText="Отмена"
        confirmLoading={editPostMutation.isPending}
      >
        <Form form={editForm} layout="vertical">
          <Form.Item
            name="text"
            label="Текст поста"
            rules={[{ required: true, message: "Введите текст поста" }]}
          >
            <Input.TextArea rows={5} placeholder="Текст поста" />
          </Form.Item>
        </Form>

        <Typography.Text strong>Текущие изображения</Typography.Text>
        <div className="edit-images-grid">
          {visibleEditingImages.length === 0 ? (
            <Typography.Text type="secondary">Нет изображений</Typography.Text>
          ) : (
            visibleEditingImages.map((image) => (
              <div key={image.id} className="edit-image-item">
                <Image
                  src={image.url}
                  alt="post"
                  width="100%"
                  height={120}
                  style={{ objectFit: "cover" }}
                />
                <Button
                  danger
                  size="small"
                  className="edit-image-remove-btn"
                  onClick={() =>
                    setRemovedFileIds((prev) =>
                      prev.includes(image.id) ? prev : [...prev, image.id],
                    )
                  }
                >
                  Удалить
                </Button>
              </div>
            ))
          )}
        </div>

        <Upload.Dragger
          className="composer-dragger"
          multiple
          accept="image/*"
          fileList={newFileList}
          beforeUpload={() => false}
          onChange={(info) => {
            const normalized = info.fileList.slice(0, remainingSlots);
            if (info.fileList.length > remainingSlots) {
              message.warning(`Можно добавить только ${remainingSlots} фото`);
            }
            setNewFileList(normalized);
          }}
          onRemove={(file) => {
            setNewFileList((prev) =>
              prev.filter((item) => item.uid !== file.uid),
            );
            return true;
          }}
        >
          <p className="ant-upload-drag-icon">
            <InboxOutlined />
          </p>
          <p className="ant-upload-text">Добавить новые фото (Drag & Drop)</p>
          <p className="ant-upload-hint">
            Свободно слотов: {remainingSlots} из {MAX_POST_IMAGES}
          </p>
        </Upload.Dragger>
      </Modal>
    </>
  );
}
