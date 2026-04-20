import { useState } from "react";
import { InboxOutlined } from "@ant-design/icons";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Form, Input, Modal, Upload, message } from "antd";
import { Controller, useForm } from "react-hook-form";
import type { UploadFile } from "antd/es/upload/interface";
import { createPost } from "../shared/postsApi";

type FormValues = {
  text: string;
};

type CreatePostModalProps = {
  open: boolean;
  onClose: () => void;
};

const MAX_POST_IMAGES = 6;

export function CreatePostModal({ open, onClose }: CreatePostModalProps) {
  const [fileList, setFileList] = useState<UploadFile[]>([]);
  const queryClient = useQueryClient();
  const { control, handleSubmit, reset } = useForm<FormValues>({
    defaultValues: { text: "" },
  });

  const createPostMutation = useMutation({
    mutationFn: createPost,
    onSuccess: () => {
      message.success("Пост опубликован");
      setFileList([]);
      reset();
      onClose();
      void queryClient.invalidateQueries({ queryKey: ["posts"] });
    },
    onError: (error) => {
      message.error(
        error instanceof Error ? error.message : "Не удалось создать пост",
      );
    },
  });

  const onSubmit = (values: FormValues) => {
    const files = fileList.flatMap((file) =>
      file.originFileObj ? [file.originFileObj as File] : [],
    );

    createPostMutation.mutate({
      text: values.text,
      files,
    });
  };

  const onCancel = () => {
    if (createPostMutation.isPending) {
      return;
    }

    setFileList([]);
    reset();
    onClose();
  };

  return (
    <Modal
      title="Создать пост"
      open={open}
      onCancel={onCancel}
      onOk={() => void handleSubmit(onSubmit)()}
      okText="Опубликовать"
      cancelText="Отмена"
      confirmLoading={createPostMutation.isPending}
      destroyOnClose
    >
      <Form layout="vertical" onFinish={handleSubmit(onSubmit)}>
        <Controller
          name="text"
          control={control}
          rules={{ required: "Введите текст поста" }}
          render={({ field, fieldState }) => (
            <Form.Item
              label="Текст"
              validateStatus={fieldState.error ? "error" : ""}
              help={fieldState.error?.message}
            >
              <Input.TextArea
                {...field}
                rows={4}
                placeholder="Что у вас нового?"
              />
            </Form.Item>
          )}
        />

        <Upload.Dragger
          className="composer-dragger"
          multiple
          accept="image/*"
          fileList={fileList}
          beforeUpload={() => false}
          onChange={(info) => {
            const normalized = info.fileList.slice(0, MAX_POST_IMAGES);
            if (info.fileList.length > MAX_POST_IMAGES) {
              message.warning(
                `Можно добавить не более ${MAX_POST_IMAGES} фото`,
              );
            }
            setFileList(normalized);
          }}
          onRemove={(file) => {
            setFileList((prev) => prev.filter((item) => item.uid !== file.uid));
            return true;
          }}
        >
          <p className="ant-upload-drag-icon">
            <InboxOutlined />
          </p>
          <p className="ant-upload-text">Перетащите фото сюда</p>
          <p className="ant-upload-hint">
            или нажмите для выбора файлов (до 6)
          </p>
        </Upload.Dragger>
      </Form>
    </Modal>
  );
}
