import { useMutation } from "@tanstack/react-query";
import { Alert, Button, Card, Form, Input, Typography } from "antd";
import { Controller, useForm } from "react-hook-form";
import { loginByEmail } from "../shared/authApi";
import { saveTokens } from "../shared/authStorage";

type AuthOverlayProps = {
  onAuthorized: () => void;
};

type AuthFormValues = {
  email: string;
};

export function AuthOverlay({ onAuthorized }: AuthOverlayProps) {
  const { control, handleSubmit } = useForm<AuthFormValues>({
    defaultValues: { email: "" },
  });

  const loginMutation = useMutation({
    mutationFn: loginByEmail,
    onSuccess: (tokens) => {
      saveTokens(tokens);
      onAuthorized();
    },
  });

  const onSubmit = (values: AuthFormValues) => {
    loginMutation.mutate({ email: values.email });
  };

  return (
    <div className="auth-overlay">
      <Card className="auth-card" title="Авторизация">
        <Typography.Paragraph type="secondary" style={{ marginTop: 0 }}>
          Введите email, чтобы получить access и refresh токены.
        </Typography.Paragraph>

        <Form layout="vertical" onFinish={handleSubmit(onSubmit)}>
          <Controller
            name="email"
            control={control}
            rules={{
              required: "Введите email",
              pattern: {
                value: /^[^\s@]+@[^\s@]+\.[^\s@]+$/,
                message: "Введите корректный email",
              },
            }}
            render={({ field, fieldState }) => (
              <Form.Item
                label="Email"
                validateStatus={fieldState.error ? "error" : ""}
                help={fieldState.error?.message}
              >
                <Input
                  {...field}
                  type="email"
                  placeholder="name@example.com"
                  size="large"
                />
              </Form.Item>
            )}
          />

          {loginMutation.isError ? (
            <Alert
              type="error"
              showIcon
              style={{ marginBottom: 12 }}
              message={
                loginMutation.error instanceof Error
                  ? loginMutation.error.message
                  : "Произошла ошибка авторизации"
              }
            />
          ) : null}

          <Button
            type="primary"
            htmlType="submit"
            block
            size="large"
            loading={loginMutation.isPending}
          >
            Войти
          </Button>
        </Form>
      </Card>
    </div>
  );
}
