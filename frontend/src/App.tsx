import { useEffect, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import {
  Button,
  Card,
  Input,
  Layout,
  Select,
  Space,
  Spin,
  Typography,
} from "antd";
import { AuthOverlay } from "./components/AuthOverlay";
import { CreatePostModal } from "./components/CreatePostCard";
import { PostFeed } from "./components/PostFeed";
import { ProfileCard } from "./components/ProfileCard";
import { refreshTokens } from "./shared/authApi";
import {
  clearTokens,
  getAccessToken,
  getRefreshToken,
  getUserFromAccessToken,
  saveTokens,
} from "./shared/authStorage";
import type { PostsSortOrder } from "./shared/postsApi";
import "./App.css";

function App() {
  const queryClient = useQueryClient();
  const initialUser = getUserFromAccessToken(getAccessToken());
  const [userProfileId, setUserProfileId] = useState<number | null>(
    initialUser?.sub ?? null,
  );
  const [isAuthorized, setIsAuthorized] = useState(() =>
    Boolean(getAccessToken()),
  );
  const [isAuthChecking, setIsAuthChecking] = useState(
    () => !getAccessToken() && Boolean(getRefreshToken()),
  );
  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);
  const [searchInput, setSearchInput] = useState("");
  const [searchText, setSearchText] = useState("");
  const [sortByDate, setSortByDate] = useState<PostsSortOrder>("desc");

  useEffect(() => {
    let cancelled = false;

    async function tryRefreshAuth() {
      const refreshToken = getRefreshToken();

      if (!refreshToken) {
        if (!cancelled) {
          setIsAuthChecking(false);
        }
        return;
      }

      try {
        const tokens = await refreshTokens({ refreshToken });
        if (!cancelled && getRefreshToken() === refreshToken) {
          saveTokens(tokens);
          const authUser = getUserFromAccessToken(tokens.accessToken);
          setUserProfileId(authUser?.sub ?? null);
          setIsAuthorized(true);
          queryClient.clear();
        }
      } catch {
        if (!cancelled && getRefreshToken() === refreshToken) {
          clearTokens();
          setUserProfileId(null);
          setIsAuthorized(false);
        }
      } finally {
        if (!cancelled) {
          setIsAuthChecking(false);
        }
      }
    }

    void tryRefreshAuth();

    return () => {
      cancelled = true;
    };
  }, [queryClient]);

  const handleAuthorized = () => {
    const authUser = getUserFromAccessToken(getAccessToken());
    setUserProfileId(authUser?.sub ?? null);
    setIsAuthorized(Boolean(authUser));
    setIsAuthChecking(false);
    queryClient.clear();
  };

  const handleLogout = () => {
    clearTokens();
    setUserProfileId(null);
    setIsAuthorized(false);
    setIsAuthChecking(false);
    queryClient.clear();
  };

  return (
    <>
      <Layout className="page-layout">
        <Layout.Content className="page-content">
          <div className="page-grid">
            <aside>
              <ProfileCard profileId={userProfileId} onLogout={handleLogout} />
            </aside>
            <main>
              <Space direction="vertical" size={12} style={{ width: "100%" }}>
                <Card className="fb-card">
                  <div className="posts-toolbar">
                    <Input.Search
                      placeholder="Поиск по постам"
                      allowClear
                      value={searchInput}
                      onChange={(event) => setSearchInput(event.target.value)}
                      onSearch={(value) => setSearchText(value.trim())}
                      className="posts-search"
                    />

                    <Select
                      value={sortByDate}
                      onChange={(value) => setSortByDate(value)}
                      options={[
                        { value: "desc", label: "Сначала новые" },
                        { value: "asc", label: "Сначала старые" },
                      ]}
                      className="posts-sort"
                    />

                    <Button
                      type="primary"
                      onClick={() => setIsCreateModalOpen(true)}
                    >
                      Создать пост
                    </Button>
                  </div>
                </Card>

                <PostFeed
                  profileId={userProfileId}
                  searchText={searchText}
                  sortByDate={sortByDate}
                />
              </Space>
            </main>
          </div>
        </Layout.Content>
      </Layout>

      <CreatePostModal
        open={isCreateModalOpen}
        onClose={() => setIsCreateModalOpen(false)}
      />

      {isAuthChecking ? (
        <div className="auth-overlay">
          <div className="auth-checking">
            <Spin size="large" />
            <Typography.Text type="secondary">
              Проверяем авторизацию...
            </Typography.Text>
          </div>
        </div>
      ) : null}

      {!isAuthorized && !isAuthChecking ? (
        <AuthOverlay onAuthorized={handleAuthorized} />
      ) : null}
    </>
  );
}

export default App;
