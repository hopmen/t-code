import { type ChangeEvent, useEffect, useMemo, useRef, useState } from "react";
import { CameraOutlined } from "@ant-design/icons";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Alert,
  Avatar,
  Button,
  Card,
  DatePicker,
  Descriptions,
  Form,
  Input,
  Modal,
  Skeleton,
  Space,
  Typography,
  message,
} from "antd";
import dayjs, { type Dayjs } from "dayjs";
import {
  getProfile,
  resolveAssetUrl,
  updateProfile,
  uploadProfileAvatar,
  type UpdateProfilePayload,
} from "../shared/profileApi";

const { Title, Link, Text } = Typography;

type EditProfileFormValues = Omit<UpdateProfilePayload, "birthDate"> & {
  birthDate: Dayjs | null;
};
type ProfileCardProps = {
  profileId: number | null;
  onLogout: () => void;
};

function formatBirthDate(value: string): string {
  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) {
    return value;
  }

  return parsed.toLocaleDateString("ru-RU", {
    day: "numeric",
    month: "long",
    year: "numeric",
  });
}

export function ProfileCard({ profileId, onLogout }: ProfileCardProps) {
  const [isEditModalOpen, setIsEditModalOpen] = useState(false);
  const [form] = Form.useForm<EditProfileFormValues>();
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const queryClient = useQueryClient();

  const profileQuery = useQuery({
    queryKey: ["profile", profileId],
    queryFn: () => getProfile(profileId as number),
    enabled: Boolean(profileId),
  });

  const updateProfileMutation = useMutation({
    mutationFn: (values: UpdateProfilePayload) =>
      updateProfile(profileId as number, values),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["profile", profileId] });
      setIsEditModalOpen(false);
      message.success("Профиль обновлён");
    },
    onError: (error) => {
      message.error(
        error instanceof Error ? error.message : "Не удалось обновить профиль",
      );
    },
  });

  const uploadAvatarMutation = useMutation({
    mutationFn: (file: File) => uploadProfileAvatar(profileId as number, file),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["profile", profileId] });
      message.success("Аватар обновлён");
    },
    onError: (error) => {
      message.error(
        error instanceof Error ? error.message : "Не удалось обновить аватар",
      );
    },
  });

  useEffect(() => {
    if (!profileQuery.data || !isEditModalOpen) {
      return;
    }

    form.setFieldsValue({
      fullName: profileQuery.data.fullName,
      birthDate: dayjs(profileQuery.data.birthDate),
      about: profileQuery.data.about,
      email: profileQuery.data.email,
      phone: profileQuery.data.phone,
    });
  }, [form, isEditModalOpen, profileQuery.data]);

  const avatarSrc = useMemo(() => {
    if (!profileQuery.data?.avatarUrl) {
      return "https://i.pravatar.cc/240?img=13";
    }

    return (
      resolveAssetUrl(profileQuery.data.avatarUrl) ??
      "https://i.pravatar.cc/240?img=13"
    );
  }, [profileQuery.data?.avatarUrl]);

  const openFileDialog = () => {
    fileInputRef.current?.click();
  };

  const onAvatarFileChange = (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];

    if (!file) {
      return;
    }

    uploadAvatarMutation.mutate(file);
    event.target.value = "";
  };

  const onSaveProfile = async () => {
    const values = await form.validateFields();

    updateProfileMutation.mutate({
      fullName: values.fullName,
      birthDate: values.birthDate ? values.birthDate.format("YYYY-MM-DD") : "",
      about: values.about,
      email: values.email,
      phone: values.phone,
    });
  };

  if (!profileId) {
    return (
      <Card className="fb-card profile-card">
        <Skeleton active avatar paragraph={{ rows: 5 }} />
      </Card>
    );
  }

  if (profileQuery.isLoading) {
    return (
      <Card className="fb-card profile-card">
        <Skeleton active avatar paragraph={{ rows: 5 }} />
      </Card>
    );
  }

  if (profileQuery.isError || !profileQuery.data) {
    return (
      <Card className="fb-card profile-card">
        <Alert
          type="error"
          showIcon
          message={
            profileQuery.error instanceof Error
              ? profileQuery.error.message
              : "Ошибка загрузки профиля"
          }
          action={
            <Button size="small" onClick={() => profileQuery.refetch()}>
              Повторить
            </Button>
          }
        />
      </Card>
    );
  }

  const profile = profileQuery.data;

  return (
    <>
      <Card className="fb-card profile-card">
        <div className="profile-avatar-wrap">
          <Avatar src={avatarSrc} size={120} />
          <Button
            shape="circle"
            icon={<CameraOutlined />}
            className="avatar-upload-btn"
            aria-label="Сменить аватар"
            onClick={openFileDialog}
            loading={uploadAvatarMutation.isPending}
          />
          <input
            ref={fileInputRef}
            type="file"
            accept="image/*"
            className="hidden-file-input"
            onChange={onAvatarFileChange}
          />
        </div>

        <Title level={3} className="profile-title">
          {profile.fullName}
        </Title>

        <Descriptions column={1} size="small" className="profile-descriptions">
          <Descriptions.Item label="Дата рождения">
            {formatBirthDate(profile.birthDate)}
          </Descriptions.Item>
          <Descriptions.Item label="О себе">
            {profile.about || <Text type="secondary">Не указано</Text>}
          </Descriptions.Item>
          <Descriptions.Item label="Email">
            <Link href={`mailto:${profile.email}`}>{profile.email}</Link>
          </Descriptions.Item>
          <Descriptions.Item label="Телефон">
            {profile.phone || <Text type="secondary">Не указан</Text>}
          </Descriptions.Item>
        </Descriptions>

        <Space direction="vertical" size={8} style={{ width: "100%" }}>
          <Button type="primary" block onClick={() => setIsEditModalOpen(true)}>
            Редактировать профиль
          </Button>
          <Button block onClick={onLogout}>
            Выйти
          </Button>
        </Space>
      </Card>

      <Modal
        title="Редактирование профиля"
        open={isEditModalOpen}
        onCancel={() => setIsEditModalOpen(false)}
        onOk={() => {
          void onSaveProfile();
        }}
        okText="Сохранить"
        cancelText="Отмена"
        confirmLoading={updateProfileMutation.isPending}
      >
        <Form form={form} layout="vertical">
          <Form.Item
            name="fullName"
            label="Имя и фамилия"
            rules={[{ required: true, message: "Введите имя и фамилию" }]}
          >
            <Input placeholder="Иван Петров" />
          </Form.Item>

          <Form.Item
            name="birthDate"
            label="Дата рождения"
            rules={[{ required: true, message: "Выберите дату рождения" }]}
          >
            <DatePicker format="YYYY-MM-DD" style={{ width: "100%" }} />
          </Form.Item>

          <Form.Item name="about" label="О себе">
            <Input.TextArea rows={3} placeholder="Краткая информация о себе" />
          </Form.Item>

          <Form.Item
            name="email"
            label="Email"
            rules={[
              { required: true, message: "Введите email" },
              { type: "email", message: "Введите корректный email" },
            ]}
          >
            <Input placeholder="ivan@example.com" />
          </Form.Item>

          <Form.Item
            name="phone"
            label="Телефон"
            rules={[{ required: true, message: "Введите телефон" }]}
          >
            <Input placeholder="+79990000001" />
          </Form.Item>
        </Form>
      </Modal>
    </>
  );
}
